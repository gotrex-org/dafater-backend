import { Injectable } from '@nestjs/common';
import { BalancesService } from '../balances/balances.service';
import type { FifoResult } from '../../common/usd-fifo';
import { SettlementRepository } from './settlement.repository';
import { FifoIn, FifoOut, runFifo } from './truck-fifo';

const EPS = 1e-9;
const r2 = (n: number) => (n < 0 ? -Math.round(-n * 100) / 100 : Math.round(n * 100) / 100);
const day = (d: Date) => d.toISOString().slice(0, 10);

type PartnerRow = Awaited<ReturnType<SettlementRepository['partnerByUid']>>;
type CapitalMovementRow = Awaited<ReturnType<SettlementRepository['capitalMovements']>>[number];
type Flows = Awaited<ReturnType<SettlementRepository['productFlows']>>;

/** صنف في عربية: اتشرى كام وبكام، واتباع منه كام، وفاضل كام. */
export interface TruckProduct {
  productId: string;
  productName: string;
  unit: string | null;
  qty: number;
  /** سعر الوحدة بالجنيه في العربية دي (تمن البضاعة بس). null = فاتورة دولار غير مسعّرة */
  unitPrice: number | null;
  capital: number | null;
  sold: number;
  left: number;
  /** سعر نفس الصنف في فاتورة الشراء اللي قبلها (من أي مورد) — لفرق الأسعار */
  prevPrice: number | null;
  prevInvoiceNo: string | null;
  /** مستحق التصفية الثابتة للوحدة على الصنف في الفاتورة دي — بيتخصم من الربح */
  fixedPerUnit: number;
}

/** جزء من سطر بيع اتصرف من العربية. */
export interface TruckSale {
  invoiceId: string;
  invoiceNo: string;
  date: string;
  clientName: string;
  productName: string;
  qty: number;
  salePrice: number | null;
  unitPrice: number | null;
  revenue: number | null;
  cost: number | null;
  /** مستحق التصفية الثابتة المرحّل على الكمية دي (اسم تاني على نفس الصنف) */
  fixedDue: number;
  opExpense: number;
  profit: number | null;
  /** باقي السطر اتصرف من عربية تانية بسعر مختلف */
  splitNote: string | null;
  /** فاتورة البيع مختارة كاملة في «الفواتير» للاسم ده، فمحسوبة هناك ومش هنا */
  countedElsewhere: boolean;
}

@Injectable()
export class SettlementTrucks {
  constructor(private repo: SettlementRepository, private balances: BalancesService) {}

  /**
   * العربيات المختارة للاسم بحسابها. كل بيعة بتصرف من أقدم بضاعة الأول (truck-fifo)،
   * فاللي اتصرف من العربية:
   *   الربح = البيع − سعر الشراء في العربية − مستحق التصفية الثابتة − مصروف التشغيل × الكمية
   * (مستحق التصفية الثابتة المرحّل على نفس الصنف من نفس الفاتورة، حتى لو اترحّل بعد البيع)
   *   النسبة = رأس ماله وقت شراء العربية ÷ تمن بضاعتها × 100، بحد أقصى 100%
   *   النصيب = الربح × النسبة — بيدخل حسابه مع كل فاتورة بيع في تاريخها.
   * اللي لسه في المخزن مالوش ربح لحد ما يتباع.
   */
  async compute(partner: PartnerRow, moves: CapitalMovementRow[]) {
    const trucks = await this.repo.trucks(partner.id);
    if (!trucks.length) return [];

    const productIds = [...new Set(trucks.flatMap((t) => t.invoice.items
      .filter((it) => !it.product.service).map((it) => it.product.id)))];
    const [flows, selectedSales, fixed] = await Promise.all([
      productIds.length ? this.repo.productFlows(productIds) : Promise.resolve(null),
      this.repo.saleInvoices(null, partner.id, true).then((rows) => new Set(rows.map((r) => r.id))),
      this.repo.fixedDues(trucks.map((t) => t.invoice.id)),
    ]);
    if (!flows) return trucks.map((t) => this.build(t, partner, moves, new Map(), new Map(), new Map(), selectedSales, fixed));

    const needsFx = flows.items.some((i) => i.invoice.kind === 'PURCHASE' && i.invoice.currency === 'USD');
    const fifo = needsFx ? await this.balances.usdFifo() : null;
    const { lots, takes, remaining } = this.walk(flows, fifo);
    return trucks.map((t) => this.build(t, partner, moves, lots, takes, remaining, selectedSales, fixed, flows));
  }

  /** سعر صرف فاتورة الشراء: الجنيه 1، والدولار من دورة الدولار لو اتسعّرت كلها. */
  private fx(inv: { id: number; currency: string }, fifo: FifoResult | null) {
    if (inv.currency !== 'USD') return 1;
    const f = fifo?.byInvoice.get(inv.id);
    return f && f.unpricedUsd <= EPS && f.rate > 0 ? f.rate : null;
  }

  private walk(flows: Flows, fifo: FifoResult | null) {
    // دفعات الشراء: (صنف، فاتورة) → كمية وسعر وحدة
    type Lot = { invoiceId: number; no: string; date: Date; seq: number; qty: number; bought: number; goods: number; fx: number | null };
    const lots = new Map<number, Lot[]>();
    const lotOf = new Map<string, Lot>();
    const ins = new Map<number, FifoIn[]>();
    const outs = new Map<number, FifoOut[]>();
    const push = <T>(m: Map<number, T[]>, k: number, v: T) => { if (!m.has(k)) m.set(k, []); m.get(k)!.push(v); };

    for (const it of flows.items) {
      if (it.invoice.kind !== 'PURCHASE' || !(it.qty > 0)) continue;
      const key = `${it.productId}:${it.invoice.id}`;
      let lot = lotOf.get(key);
      if (!lot) {
        lot = { invoiceId: it.invoice.id, no: it.invoice.no, date: it.invoice.date, seq: it.id, qty: 0, bought: 0, goods: 0, fx: this.fx(it.invoice, fifo) };
        lotOf.set(key, lot);
        push(lots, it.productId, lot);
      }
      lot.qty += it.qty;
      lot.bought += it.qty;
      lot.goods += it.qty * it.price;
    }

    // المرتجع المربوط بفاتورة بيقلّل منها هي، والمش مربوط بيدخل أو يخرج من المخزن
    const saleReturned = new Map<string, number>();
    for (const r of flows.returns) {
      const linked = r.return.invoiceId;
      if (r.return.kind === 'PURCHASE') {
        const lot = linked != null ? lotOf.get(`${r.productId}:${linked}`) : undefined;
        if (lot) lot.qty -= r.qty;
        else push(outs, r.productId, { at: r.return.date, seq: r.id, qty: r.qty, saleItemId: null });
      } else if (linked != null) {
        const k = `${r.productId}:${linked}`;
        saleReturned.set(k, (saleReturned.get(k) ?? 0) + r.qty);
      } else {
        push(ins, r.productId, { at: r.return.date, seq: r.id, qty: r.qty, lot: null });
      }
    }

    for (const [productId, list] of lots) {
      for (const l of list) push(ins, productId, { at: l.date, seq: l.seq, qty: l.qty, lot: l.invoiceId });
    }
    for (const it of flows.items) {
      if (it.invoice.kind !== 'SALE') continue;
      const k = `${it.productId}:${it.invoice.id}`;
      const back = Math.min(saleReturned.get(k) ?? 0, it.qty);
      if (back > 0) saleReturned.set(k, (saleReturned.get(k) ?? 0) - back);
      push(outs, it.productId, { at: it.invoice.date, seq: it.id, qty: it.qty - back, saleItemId: it.id });
    }
    // مرتجع بيع أكبر من الفاتورة: الزيادة بترجع المخزن
    for (const r of flows.returns) {
      if (r.return.kind !== 'SALE' || r.return.invoiceId == null) continue;
      const k = `${r.productId}:${r.return.invoiceId}`;
      const extra = saleReturned.get(k) ?? 0;
      if (extra > EPS) {
        push(ins, r.productId, { at: r.return.date, seq: r.id, qty: extra, lot: null });
        saleReturned.set(k, 0);
      }
    }
    for (const a of flows.adjustments) {
      if (a.qty > 0) push(ins, a.productId, { at: a.date, seq: a.id, qty: a.qty, lot: null });
      else if (a.qty < 0) push(outs, a.productId, { at: a.date, seq: a.id, qty: -a.qty, saleItemId: null });
    }
    // السلفة تخرج بتاريخها، والبضاعة الراجعة تدخل بتاريخ كل رد.
    for (const l of flows.loans) {
      if (l.qty > 0) push(outs, l.productId, { at: l.date, seq: l.id, qty: l.qty, saleItemId: null });
      let detailed = 0;
      for (const r of l.returns ?? []) {
        detailed += r.qty;
        if (r.qty > 0) push(ins, l.productId, { at: r.date, seq: l.id, qty: r.qty, lot: null });
      }
      const legacy = (l.returnedQty ?? 0) - detailed;
      if (legacy > 1e-9) push(ins, l.productId, { at: l.returnDate ?? l.date, seq: l.id, qty: legacy, lot: null });
    }

    const takes = new Map<number, { saleItemId: number; lot: number | null; qty: number }[]>();
    const remaining = new Map<string, number>();
    const productIds = new Set([...ins.keys(), ...outs.keys()]);
    for (const p of productIds) {
      const res = runFifo(ins.get(p) ?? [], outs.get(p) ?? []);
      takes.set(p, res.takes);
      for (const [lot, left] of res.remaining) remaining.set(`${p}:${lot}`, left);
    }
    return { lots, takes, remaining };
  }

  private capitalAt(partner: PartnerRow, date: Date, moves: CapitalMovementRow[]) {
    const t = date.getTime();
    return moves.reduce((sum, m) => (m.date.getTime() <= t ? sum + m.amount : sum), partner.capital);
  }

  private build(
    truck: Awaited<ReturnType<SettlementRepository['trucks']>>[number],
    partner: PartnerRow,
    moves: CapitalMovementRow[],
    lots: ReturnType<SettlementTrucks['walk']>['lots'],
    takes: ReturnType<SettlementTrucks['walk']>['takes'],
    remaining: Map<string, number>,
    selectedSales: Set<number>,
    fixed: Map<string, number>,
    flows?: Flows,
  ) {
    const inv = truck.invoice;
    const warnings: string[] = [];
    if (inv.fake) warnings.push('فاتورة الشراء أصبحت وهمية، فهي غير محسوبة');

    // أصناف العربية (الخدمية بره)، والسطور المكررة لنفس الصنف بتتجمع
    const byProduct = new Map<number, { product: typeof inv.items[number]['product']; qty: number; goods: number }>();
    for (const it of inv.items) {
      if (it.product.service || !(it.qty > 0)) continue;
      const g = byProduct.get(it.product.id) ?? { product: it.product, qty: 0, goods: 0 };
      g.qty += it.qty;
      g.goods += it.qty * it.price;
      byProduct.set(it.product.id, g);
    }

    const saleItem = new Map((flows?.items ?? []).filter((i) => i.invoice.kind === 'SALE').map((i) => [i.id, i]));
    const unitOfLot = (productId: number, invoiceId: number | null) => {
      if (invoiceId == null) return null;
      const l = (lots.get(productId) ?? []).find((x) => x.invoiceId === invoiceId);
      return l && l.fx != null && l.bought > EPS ? (l.goods * l.fx) / l.bought : null;
    };

    const products: TruckProduct[] = [];
    const sales: TruckSale[] = [];
    // الأرقام الخام (من غير تقريب) لكل بيعة — للنصيب وحساب الاسم
    const raw: { saleId: number; uid: string; no: string; date: Date; profit: number | null; countedElsewhere: boolean }[] = [];
    let capital = 0;
    let unpriced = 0;
    let usdNoRate = 0;

    for (const [productId, g] of byProduct) {
      const lot = (lots.get(productId) ?? []).find((l) => l.invoiceId === inv.id);
      const fx = lot?.fx ?? (inv.currency === 'USD' ? null : 1);
      const unitPrice = fx == null || !(g.qty > 0) ? null : (g.goods * fx) / g.qty;
      if (unitPrice == null) unpriced += 1;
      else capital += g.goods * fx!;

      // الشراء اللي قبلها لنفس الصنف (بالتاريخ، وفي نفس اليوم الأقدم إدخالاً)
      const before = (lots.get(productId) ?? [])
        .filter((l) => l.invoiceId !== inv.id && (l.date < inv.date || (l.date.getTime() === inv.date.getTime() && l.seq < (lot?.seq ?? 0))))
        .sort((a, b) => b.date.getTime() - a.date.getTime() || b.seq - a.seq)
        .find((l) => l.fx != null && l.bought > EPS);
      const prevPrice = before ? (before.goods * before.fx!) / before.bought : null;
      // إجمالي التصفية الثابتة على الصنف ÷ كميته في الفاتورة (ممكن تكون على جزء منه بس)
      const fixedPerUnit = g.qty > EPS ? (fixed.get(`${inv.id}:${productId}`) ?? 0) / g.qty : 0;

      let sold = 0;
      const mine = (takes.get(productId) ?? []).filter((t) => t.lot === inv.id);
      const others = (takes.get(productId) ?? []).filter((t) => t.lot !== inv.id);
      for (const t of mine) {
        const s = saleItem.get(t.saleItemId);
        if (!s) continue;
        sold += t.qty;
        const rate = s.invoice.currency === 'USD' ? (s.invoice.exchangeRate || 0) : 1;
        if (s.invoice.currency === 'USD' && !(rate > 0)) usdNoRate += 1;
        const salePrice = rate > 0 ? s.price * rate : null;
        const opExpense = t.qty * (partner.cartonExpense || 0);
        const revenue = salePrice == null ? null : t.qty * salePrice;
        const cost = unitPrice == null ? null : t.qty * unitPrice;
        const fixedDue = t.qty * fixedPerUnit;
        // باقي نفس السطر من دفعة تانية بسعر مختلف
        const rest = others.filter((o) => o.saleItemId === t.saleItemId);
        let splitNote: string | null = null;
        if (rest.length) {
          const parts = rest.map((o) => {
            const u = unitOfLot(productId, o.lot);
            const src = o.lot == null ? 'رصيد سابق' : `فاتورة شراء #${(lots.get(productId) ?? []).find((l) => l.invoiceId === o.lot)?.no ?? ''}`;
            return `${r2(o.qty)} من ${src}${u != null ? ` بسعر ${r2(u)}` : ''}`;
          });
          splitNote = `باقي السطر: ${parts.join('، ')}`;
        }
        sales.push({
          invoiceId: s.invoice.uid,
          invoiceNo: s.invoice.no,
          date: day(s.invoice.date),
          clientName: s.invoice.party?.name ?? '',
          productName: g.product.name,
          qty: r2(t.qty),
          salePrice: salePrice == null ? null : r2(salePrice),
          unitPrice: unitPrice == null ? null : r2(unitPrice),
          revenue: revenue == null ? null : r2(revenue),
          cost: cost == null ? null : r2(cost),
          fixedDue: r2(fixedDue),
          opExpense: r2(opExpense),
          profit: revenue == null || cost == null ? null : r2(revenue - cost - fixedDue - opExpense),
          splitNote,
          countedElsewhere: selectedSales.has(s.invoice.id),
        });
        raw.push({
          saleId: s.invoice.id, uid: s.invoice.uid, no: s.invoice.no, date: s.invoice.date,
          profit: revenue == null || cost == null ? null : revenue - cost - fixedDue - opExpense,
          countedElsewhere: selectedSales.has(s.invoice.id),
        });
      }

      const left = remaining.get(`${productId}:${inv.id}`) ?? 0;
      products.push({
        productId: g.product.uid,
        productName: g.product.name,
        unit: g.product.unit,
        qty: r2(g.qty),
        unitPrice: unitPrice == null ? null : r2(unitPrice),
        capital: unitPrice == null ? null : r2(g.goods * fx!),
        sold: r2(sold),
        left: r2(left),
        prevPrice: prevPrice == null ? null : r2(prevPrice),
        prevInvoiceNo: before?.no ?? null,
        fixedPerUnit: r2(fixedPerUnit),
      });
    }

    if (unpriced) warnings.push('فاتورة الشراء بالدولار غير مسعّرة بالكامل من الوكيل. الفاتورة غير محسوبة حتى التسعير');
    if (usdNoRate) warnings.push(`${usdNoRate} بيعة بالدولار بدون سعر صرف، وغير محسوبة`);
    if (sales.some((s) => s.countedElsewhere)) {
      warnings.push('بعض فواتير البيع مختارة كاملة في «فواتير بيع (الطريقة السابقة)»، فهي محسوبة هناك وغير محسوبة هنا');
    }

    const ownCapital = this.capitalAt(partner, inv.date, moves);
    const computable = !inv.fake && !unpriced && capital > EPS;
    const percent = computable ? Math.min(100, (ownCapital / capital) * 100) : 0;

    // نصيبه من كل فاتورة بيع (ممكن خسارة) — سطر في حسابه بتاريخ البيع
    const groups = new Map<number, { saleId: number; uid: string; no: string; date: Date; profit: number }>();
    for (const s of raw) {
      if (!computable || s.countedElsewhere || s.profit == null) continue;
      const g = groups.get(s.saleId) ?? { saleId: s.saleId, uid: s.uid, no: s.no, date: s.date, profit: 0 };
      g.profit += s.profit;
      groups.set(s.saleId, g);
    }
    const saleShares = [...groups.values()].map((g) => ({ ...g, share: (g.profit * percent) / 100 }));
    const rawProfit = saleShares.reduce((s, g) => s + g.profit, 0);
    const rawShare = saleShares.reduce((s, g) => s + g.share, 0);

    const qty = products.reduce((s, p) => s + p.qty, 0);
    const soldQty = products.reduce((s, p) => s + p.sold, 0);
    const leftQty = products.reduce((s, p) => s + p.left, 0);
    const priceDiffs = products
      .filter((p) => p.unitPrice != null && p.prevPrice != null && Math.abs(p.unitPrice - p.prevPrice) >= 0.005)
      .map((p) => ({ productName: p.productName, prevPrice: p.prevPrice!, unitPrice: p.unitPrice!, prevInvoiceNo: p.prevInvoiceNo }));
    const m = inv.manifests[0];

    return {
      rowId: truck.id,
      id: inv.uid,
      invoiceNo: inv.no,
      date: day(inv.date),
      supplierName: inv.party?.name ?? '',
      currency: inv.currency,
      vehicleNo: m?.vehicleNo ?? null,
      vehicleLabel: m?.vehicleLabel ?? null,
      manifestNo: m?.no ?? null,
      note: truck.note,
      capital: r2(capital),
      ownCapital: r2(ownCapital),
      percent: r2(percent),
      qty: r2(qty),
      soldQty: r2(soldQty),
      leftQty: r2(leftQty),
      profit: computable ? r2(rawProfit) : null,
      share: computable ? r2(rawShare) : null,
      computable,
      priceDiffs,
      warnings,
      products,
      sales: sales.sort((a, b) => a.date.localeCompare(b.date)),
      saleShares,
      rawProfit,
      rawShare,
    };
  }
}
