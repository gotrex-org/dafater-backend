import { BadRequestException, Injectable } from '@nestjs/common';
import { Activity, InvoiceKind } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BalancesService } from '../balances/balances.service';
import { SettlementService } from '../settlement/settlement.service';
import { LEDGER_TYPES } from '../settlement/settlement-ledger.repository';
import { computeVehicleProfits, DEAL_FREIGHT_TX_TYPE, FREIGHT_TX_TYPE, SHIP_KIND_LABEL, SHIPPING_EXPENSE_TX_TYPE, shipKindOf, isCartonRecovery } from '../../common/vehicle-profit';
import { agentRates } from '../../common/agent-rate';
import { rateAtDate } from '../../common/usd-fifo';
import { INVOICE_CONTRACTOR_FREIGHT_TYPE } from '../../common/activity';

// حركات المصاريف اللي بتتوزّع على النشاطين في تقريري التجارة والشحن.
// «ناولون مقاول» = ناولون نقلة عند مقاول النوالين الداخلية: بدون خزنة، فمبلغه في expAmt.
const EXPENSE_TYPES = ['مصروف', 'مصروف مخزن', 'ناولون مقاول', SHIPPING_EXPENSE_TX_TYPE];

const CARTON_RECOVERY_LABEL = 'استرداد الكراتين (شفتنة على العملاء)';

// Business-intelligence reports aggregated from invoices/returns. The app's scale (a few
// thousand rows) makes in-memory aggregation simpler and fast enough vs. raw SQL.
@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private balances: BalancesService,
    private settlement: SettlementService,
  ) {}

  // مبلغ حركة مصروف: صرف − توريد، أو مبلغ المصروف من غير خزنة (تسوية عهدة كمصروف).
  private expenseAmount(t: { cashOut: number; cashIn: number; expAmt: number }) {
    return (t.cashOut || 0) - (t.cashIn || 0) || t.expAmt || 0;
  }

  // نصيب النشاط من مبلغ: المشترك بيتقسم بالنسبة المتثبّتة على الحركة.
  private portion(amount: number, activity: Activity, shippingPct: number | null, want: 'TRADE' | 'SHIPPING') {
    if (activity === 'SHARED') {
      const ship = (shippingPct ?? 50) / 100;
      return amount * (want === 'SHIPPING' ? ship : 1 - ship);
    }
    return activity === want ? amount : 0;
  }

  private async expenseRows(from?: string, to?: string) {
    const date = this.range(from, to);
    return this.prisma.transaction.findMany({
      // الناولون المحمّل على صنف داخل تكلفته (unitCost)، فلا يُحسب مصروفاً مرة ثانية.
      where: { type: { in: EXPENSE_TYPES }, freightInvoiceId: null, ...(date ? { date } : {}) },
      select: {
        type: true, activity: true, shippingPct: true, manifestId: true, shipKind: true,
        cashOut: true, cashIn: true, expAmt: true,
        category: { select: { name: true, vehicleLink: true, addsToGoods: true } },
      },
    });
  }

  /**
   * تكلفة بضاعة فواتير البيع في الفترة بالوارد أولاً يصرف أولاً (balances.saleCosting).
   * سعر التقييم اليدوي مابيدخلش هنا. الكمية اللي اتباعت ولسه ما اتشرتش، بيعها وتكلفتها بره
   * الأرقام لحد الشراء، وبترجع لوحدها أول ما فاتورة الشراء تتسجل.
   */
  private async goodsCosting(from?: string, to?: string) {
    const date = this.range(from, to);
    const invoices = await this.prisma.invoice.findMany({
      where: { fake: false, pending: false, ...(date ? { date } : {}) },
      select: {
        kind: true, discount: true,
        items: { select: { id: true, qty: true, price: true, productId: true, product: { select: { uid: true, name: true, unit: true, service: true } } } },
      },
    });
    const returns = await this.prisma.return.findMany({
      where: date ? { date } : {},
      select: { kind: true, date: true, items: { select: { qty: true, price: true, productId: true, product: { select: { service: true } } } } },
    });
    const fifo = await this.balances.usdFifo();
    const costings = new Map<number, Awaited<ReturnType<BalancesService['saleCosting']>>>();
    const costingOf = async (productId: number) => {
      if (!costings.has(productId)) costings.set(productId, await this.balances.saleCosting(productId, fifo));
      return costings.get(productId)!;
    };

    let sales = 0, salesDiscount = 0, cogs = 0, purchases = 0, salesCount = 0;
    let pendingSales = 0, salesAwaitingPurchase = 0;
    const byProduct = new Map<string, { name: string; unit: string | null; qty: number; sales: number; cost: number }>();
    for (const inv of invoices) {
      const goods = inv.items.filter((it) => !it.product?.service);
      const total = goods.reduce((s, it) => s + it.qty * it.price, 0);
      // الخصم بيتخصم من الأصناف الأول — نفس ترحيل الفاتورة.
      const disc = Math.min(inv.discount || 0, total);
      if (inv.kind === InvoiceKind.PURCHASE) { purchases += total - disc; continue; }
      if (goods.length) salesCount += 1;
      let pendingHere = 0;
      for (const it of goods) {
        const line = (await costingOf(it.productId)).lines.get(it.id) ?? { qty: 0, cost: 0, pendingQty: it.qty };
        pendingHere += line.pendingQty * it.price;
        if (line.qty <= 0) continue;
        sales += line.qty * it.price;
        cogs += line.cost;
        const key = it.product.uid;
        const row = byProduct.get(key) ?? { name: it.product.name, unit: it.product.unit, qty: 0, sales: 0, cost: 0 };
        row.qty += line.qty; row.sales += line.qty * it.price; row.cost += line.cost;
        byProduct.set(key, row);
      }
      if (pendingHere > 0) { salesAwaitingPurchase += 1; pendingSales += pendingHere; }
      // خصم الجزء المستني شراء يتحسب معاه بعد الشراء.
      salesDiscount += total > 0 ? disc * (1 - pendingHere / total) : 0;
    }

    let salesReturns = 0, returnsCost = 0, pendingReturns = 0;
    for (const r of returns) {
      if (r.kind !== InvoiceKind.SALE) continue;
      for (const it of r.items) {
        if (it.product?.service) continue;
        const unit = (await costingOf(it.productId)).costAt(r.date);
        if (unit == null) { pendingReturns += it.qty * it.price; continue; }
        salesReturns += it.qty * it.price;
        returnsCost += it.qty * unit;
      }
    }
    // التكلفة بالمتوسط تتحرك مع الكمية فقط، فالحركات التالية تغيّر قيمة المخزون بدون بيع،
    // وفرقها يدخل الأرباح والخسائر هنا:
    // 1) عجز وزيادة المخزن (سجل التسويات) = الكمية × المتوسط يومها. التحويل بين المخزنين
    //    سطران بنفس اليوم فيلغي بعضه.
    const priceOf = new Map((await this.prisma.product.findMany({ select: { id: true, price: true } })).map((p) => [p.id, p.price]));
    const unitAt = async (productId: number, d: Date) => {
      const c = await costingOf(productId);
      const u = c.costAt(d);
      if (u != null) return u;
      const manual = priceOf.get(productId) ?? 0;
      return !c.hasPurchases && manual > 0 ? manual : null;
    };
    const adjustments = await this.prisma.adjustment.findMany({
      where: { ...(date ? { date } : {}), product: { service: false } },
      select: { productId: true, date: true, qty: true },
    });
    const adjNet = new Map<string, { productId: number; date: Date; qty: number }>();
    for (const a of adjustments) {
      const k = `${a.productId}|${a.date.getTime()}`;
      const row = adjNet.get(k) ?? { productId: a.productId, date: a.date, qty: 0 };
      row.qty += a.qty;
      adjNet.set(k, row);
    }
    let stockAdjustments = 0, unpricedAdjustments = 0;
    for (const a of adjNet.values()) {
      if (Math.abs(a.qty) < 1e-9) continue;
      const u = await unitAt(a.productId, a.date);
      if (u == null) { unpricedAdjustments += 1; continue; }
      stockAdjustments += a.qty * u;
    }

    // 2) مرتجع الشراء: البضاعة تخرج بالمتوسط، والمورد ينزل بسعر المرتجع. المورد الدولاري
    //    بسعر الوكيل في تاريخ المرتجع (نفس تقييم شريحته في دورة الدولار).
    const purchaseRets = await this.prisma.return.findMany({
      where: { kind: InvoiceKind.PURCHASE, ...(date ? { date } : {}) },
      select: { date: true, party: { select: { currency: true } }, items: { select: { qty: true, price: true, productId: true, product: { select: { service: true } } } } },
    });
    const rates = purchaseRets.some((r) => r.party.currency === 'USD') ? await agentRates(this.prisma as any) : [];
    let purchaseReturnsDiff = 0;
    for (const r of purchaseRets) {
      const rate = r.party.currency === 'USD' ? rateAtDate(rates, r.date) : 1;
      if (!rate) continue;
      for (const it of r.items) {
        if (it.product?.service) continue;
        const u = await unitAt(it.productId, r.date);
        if (u == null) continue;
        purchaseReturnsDiff += it.qty * (it.price * rate - u);
      }
    }

    return {
      sales, salesDiscount, cogs, purchases, salesCount, byProduct, salesReturns, returnsCost, pendingSales, pendingReturns, salesAwaitingPurchase,
      stockAdjustments, unpricedAdjustments, purchaseReturnsDiff,
    };
  }

  /**
   * تقرير التجارة: مبيعات الأصناف، تكلفتها، ربح التجارة، والمخزون.
   * التكلفة من goodsCosting: آخر سعر شراء للصنف لحد تاريخ البيع (شامل الناولون الداخلي والشاي والعمولة)،
   * أو سعر التقييم اليدوي لو متحدد على الصنف — نفس تقييم المخزون.
   */
  async tradeReport(from?: string, to?: string) {
    // مستحقات التصفية الثابتة جزء من تكلفة الأصناف — تتحدّث الأول عشان تعديلات الفواتير توصل
    await this.settlement.syncAllFixed();
    const date = this.range(from, to);
    const costing = await this.goodsCosting(from, to);
    let { sales, cogs, purchases, salesCount } = costing;
    const { salesDiscount, byProduct, salesReturns, returnsCost, salesAwaitingPurchase, stockAdjustments, unpricedAdjustments, purchaseReturnsDiff } = costing;
    // البيع الخارجي: أصنافه تجارة زي فاتورة البيع، وتكلفتها سعر الشراء من المورد (بالجنيه)
    // + الشاي والعمولة على البند. الناولون بيتحسب هنا لو العملية مش على عربية — لو على
    // عربية بيتخصم من ربح العربية في تقرير الشحن، فمايتحسبش مرتين.
    // المورد الدولاري: التكلفة بسعر دفعات الوكيل اللي قابلت حركة «شراء خارجي» (FIFO).
    // لو جزء منها غير مسعّر لسه، العملية كلها بتطلع من التقرير بدل ما تتحسب بتكلفة
    // ناقصة، وبترجع لوحدها أول ما الوكيل يورّد — وعددها بيرجع في dealsWithoutRate.
    const deals = await this.prisma.deal.findMany({
      where: date ? { date } : {},
      select: {
        supplier: { select: { currency: true } },
        transactions: { where: { type: 'شراء خارجي' }, select: { id: true } },
        _count: { select: { manifests: true } },
        items: { select: { qty: true, price: true, buyPrice: true, freight: true, tea: true, commission: true, product: { select: { uid: true, name: true, unit: true, service: true } } } },
      },
    });
    let dealsWithoutRate = 0;
    const dealFifo = deals.some((d) => d.supplier.currency === 'USD') ? await this.balances.usdFifo() : null;
    for (const d of deals) {
      const goods = d.items.filter((it) => !it.product?.service);
      if (!goods.length) continue;
      let rate = 1;
      if (d.supplier.currency === 'USD') {
        const legs = d.transactions.map((t) => dealFifo?.byTx.get(t.id));
        if (legs.some((l) => (l?.unpricedUsd ?? 0) > 1e-9)) { dealsWithoutRate += 1; continue; }
        const priced = legs.reduce((s, l) => s + (l?.pricedUsd ?? 0), 0);
        rate = priced > 0 ? legs.reduce((s, l) => s + (l?.egp ?? 0), 0) / priced : 0;
      }
      salesCount += 1;
      for (const it of goods) {
        const sale = it.qty * it.price;
        const buy = it.qty * (it.buyPrice || 0) * rate;
        const c = buy + (it.tea || 0) + (it.commission || 0) + (d._count.manifests ? 0 : it.freight || 0);
        sales += sale;
        purchases += buy;
        cogs += c;
        const key = it.product.uid;
        const row = byProduct.get(key) ?? { name: it.product.name, unit: it.product.unit, qty: 0, sales: 0, cost: 0 };
        row.qty += it.qty; row.sales += sale; row.cost += c;
        byProduct.set(key, row);
      }
    }

    // مستحقات التصفية الثابتة على أصناف البيع الخارجي: جزء من تكلفة الصنف في العملية.
    // (أصناف فواتير الشراء مستحقها داخل تكلفة آخر شراء نفسها — balances.unitCost.)
    const dealDues = await this.prisma.transaction.findMany({
      where: { type: LEDGER_TYPES.due, partnerItem: { is: { deal: { is: date ? { date } : {} } } } },
      select: { credit: true, debit: true, partnerItem: { select: { product: { select: { uid: true, name: true, unit: true } } } } },
    });
    for (const t of dealDues) {
      const p = t.partnerItem?.product;
      if (!p) continue;
      const c = (t.credit || 0) - (t.debit || 0);
      cogs += c;
      const row = byProduct.get(p.uid) ?? { name: p.name, unit: p.unit, qty: 0, sales: 0, cost: 0 };
      row.cost += c;
      byProduct.set(p.uid, row);
    }

    // تكاليف البيع اللي مش داخلة تكلفة الصنف. ناولون وشاي وعمولة بنود الشراء داخلين تكلفة
    // الوحدة، فهنا بتوع فواتير البيع بس. ناولون البيع المربوط بعربية بيتخصم من ربح الشحن.
    const saleCashAgg = await this.prisma.transaction.aggregate({
      where: {
        ...(date ? { date } : {}),
        OR: [
          { type: FREIGHT_TX_TYPE, invoice: { kind: InvoiceKind.SALE, manifests: { none: {} } } },
          { type: 'شاي', invoice: { kind: InvoiceKind.SALE } },
        ],
      },
      _sum: { cashOut: true, cashIn: true },
    });
    // ناولون صنف البيع على مقاول: مبلغه له على حسابه (credit) بدل الخزنة.
    const saleContractorAgg = await this.prisma.transaction.aggregate({
      where: { ...(date ? { date } : {}), type: INVOICE_CONTRACTOR_FREIGHT_TYPE, invoice: { kind: InvoiceKind.SALE, manifests: { none: {} } } },
      _sum: { credit: true },
    });
    const saleFreight = (saleCashAgg._sum.cashOut || 0) - (saleCashAgg._sum.cashIn || 0) + (saleContractorAgg._sum.credit || 0);
    // العمولات: كل عمولات فواتير البيع، وعمولة الفاتورة كلها على الشراء (عمولة البند داخل
    // تكلفة الوحدة)، وعمولة العملية كلها في البيع الخارجي (عمولة البند داخل تكلفتها فوق).
    const saleCommAgg = await this.prisma.transaction.aggregate({
      where: { type: 'commission', invoice: { kind: InvoiceKind.SALE }, ...(date ? { date } : {}) },
      _sum: { credit: true, debit: true },
    });
    const purchaseCommAgg = await this.prisma.invoice.aggregate({
      where: { kind: InvoiceKind.PURCHASE, fake: false, pending: false, ...(date ? { date } : {}) },
      _sum: { commissionAmount: true },
    });
    const dealCommAgg = await this.prisma.transaction.aggregate({
      where: { type: 'commission', dealId: { not: null }, ...(date ? { date } : {}) },
      _sum: { credit: true, debit: true },
    });
    const dealItemComm = deals.reduce((s, d) => s + d.items.reduce((t, it) => t + (it.product?.service ? 0 : it.commission || 0), 0), 0);
    const commissions = (saleCommAgg._sum.credit || 0) - (saleCommAgg._sum.debit || 0)
      + (purchaseCommAgg._sum.commissionAmount || 0)
      + Math.max(0, (dealCommAgg._sum.credit || 0) - (dealCommAgg._sum.debit || 0) - dealItemComm);
    // الخصم المنفصل: من المورد (عليه) إيراد، ولأي طرف تاني (له) مصروف.
    const discAgg = await this.prisma.transaction.aggregate({
      where: { type: 'خصم', ...(date ? { date } : {}) },
      _sum: { credit: true, debit: true },
    });
    const discountsEarned = discAgg._sum.debit || 0;
    const discountsGiven = discAgg._sum.credit || 0;

    const expenses = await this.expenseRows(from, to);
    let tradeExpenses = 0;
    // البنود المعلّمة «تضاف على البضاعة» جزء من التكلفة، مش مصروف بعد مجمل الربح.
    let goodsExpenses = 0;
    const expByCat = new Map<string, number>();
    for (const e of expenses) {
      const amt = this.portion(this.expenseAmount(e), e.activity, e.shippingPct, 'TRADE');
      if (!amt) continue;
      if (e.category?.addsToGoods) { goodsExpenses += amt; continue; }
      tradeExpenses += amt;
      const k = e.category?.name ?? (e.type === 'ناولون مقاول' ? 'ناولون داخلي' : 'بدون بند');
      expByCat.set(k, (expByCat.get(k) ?? 0) + amt);
    }
    // «مصروف بضاعة» يدخل تكلفة الأصناف الموزّع عليها. الجزء غير الموزّع، أو الموزّع على
    // صنف حُذف من فاتورته أو فاتورة حُذفت، يُحسب هنا مع مصاريف البضاعة حتى لا يضيع.
    // الحركات القديمة (قبل GoodsCostShare) مبلغها داخل ناولون البند، فلا تُحسب هنا.
    const goodsTxs = await this.prisma.transaction.findMany({
      where: { type: 'مصروف بضاعة', goodsCostShares: { some: {} }, ...(date ? { date } : {}) },
      select: { cashOut: true, cashIn: true, goodsCostShares: { select: { fraction: true, invoiceId: true, productId: true } } },
    });
    const shareKeys = goodsTxs.flatMap((t) => t.goodsCostShares).filter((s) => s.invoiceId != null && s.productId != null);
    const pricedLines = shareKeys.length
      ? await this.prisma.invoiceItem.findMany({
        where: { qty: { gt: 0 }, price: { gt: 0 }, OR: shareKeys.map((s) => ({ invoiceId: s.invoiceId!, productId: s.productId! })) },
        select: { invoiceId: true, productId: true },
      })
      : [];
    const live = new Set(pricedLines.map((l) => `${l.invoiceId}|${l.productId}`));
    for (const t of goodsTxs) {
      const unallocated = t.goodsCostShares
        .filter((s) => !live.has(`${s.invoiceId}|${s.productId}`))
        .reduce((s, x) => s + x.fraction, 0);
      goodsExpenses += ((t.cashOut || 0) - (t.cashIn || 0)) * unallocated;
    }

    const warehouses = await this.prisma.warehouse.findMany({ select: { id: true, uid: true, name: true } });
    const values = await this.balances.warehouseValues();
    const inventory = warehouses.map((w) => ({ id: w.uid, name: w.name, value: values.get(w.id) ?? 0 }));

    const netSales = sales - salesDiscount - salesReturns;
    const cost = cogs - returnsCost;
    const grossProfit = netSales - cost - goodsExpenses;
    return {
      sales, salesDiscount, salesReturns, netSales, salesCount,
      cost, goodsExpenses, grossProfit,
      saleFreight, commissions, discountsEarned, discountsGiven,
      expenses: tradeExpenses,
      expensesByCategory: [...expByCat.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total),
      // عجز/زيادة المخزن وفرق مرتجع الشراء: موجب = مكسب، سالب = خسارة.
      stockAdjustments, unpricedAdjustments, purchaseReturnsDiff,
      netProfit: grossProfit - saleFreight - commissions + discountsEarned - discountsGiven - tradeExpenses
        + stockAdjustments + purchaseReturnsDiff,
      purchases,
      dealsWithoutRate,
      salesAwaitingPurchase,
      products: [...byProduct.entries()]
        .map(([id, v]) => ({ id, ...v, profit: v.sales - v.cost }))
        .sort((a, b) => b.sales - a.sales),
      // المخزون الحالي (مش مرتبط بالفترة)
      inventory: { total: inventory.reduce((s, w) => s + w.value, 0), warehouses: inventory },
    };
  }

  /**
   * تقرير الشحن: إيرادات البنود، تكاليف العربيات، مصاريف المخزن، وربح الشحن.
   *   الإيراد = بنود الشحن على فواتير البيع (+ الأصناف الخدمية القديمة) + العطلة وفرق الوزن على العملاء
   *   تكاليف العربيات = الإيجار + الجمرك والتخليص + التحميل والشفتنة + عطلة وفرق وزن وشاي السائقين
   *                     + بنود الشحن على فواتير الشراء + ناولون فواتير البيع المربوطة بعربية
   *   مصاريف المخزن = مصاريف بنشاط الشحن (غير التحميل والشفتنة) + نصيب الشحن من المرتبات
   */
  async shippingSummary(from?: string, to?: string) {
    const date = this.range(from, to);
    const dateWhere = date ? { date } : {};

    const charges = await this.prisma.invoiceCharge.findMany({
      where: { invoice: { fake: false, pending: false, ...dateWhere } },
      select: { qty: true, price: true, chargeType: { select: { name: true } }, invoice: { select: { kind: true, manifests: { where: { shiftCartons: { gt: 0 } }, select: { id: true } } } } },
    });
    const legacy = await this.prisma.invoiceItem.findMany({
      where: { product: { service: true }, invoice: { fake: false, pending: false, ...dateWhere } },
      select: { qty: true, price: true, product: { select: { name: true } }, invoice: { select: { kind: true } } },
    });
    // بنود الشحن على عمليات البيع الخارجي — إيراد على العميل زي فاتورة البيع.
    const dealCharges = await this.prisma.dealCharge.findMany({
      where: { deal: dateWhere },
      select: { qty: true, price: true, chargeType: { select: { name: true } }, deal: { select: { manifests: { where: { shiftCartons: { gt: 0 } }, select: { id: true } } } } },
    });
    const incomeBy = new Map<string, number>();
    const purchaseChargesBy = new Map<string, number>();
    // شفتنة على العميل: إيراد لو على عربيتها شفتنة في كشفها، وإلا استرداد ثمن كراتين من مصاريف المخزن.
    let cartonRecovery = 0;
    for (const c of [
      ...charges.map((c) => ({ name: c.chargeType.name, total: c.qty * c.price, kind: c.invoice.kind, shifted: c.invoice.manifests.length > 0 })),
      ...legacy.map((l) => ({ name: l.product.name, total: l.qty * l.price, kind: l.invoice.kind, shifted: false })),
      ...dealCharges.map((c) => ({ name: c.chargeType.name, total: c.qty * c.price, kind: InvoiceKind.SALE, shifted: c.deal.manifests.length > 0 })),
    ]) {
      if (!c.shifted && isCartonRecovery(c.name, c.kind)) { cartonRecovery += c.total; continue; }
      const m = c.kind === InvoiceKind.SALE ? incomeBy : purchaseChargesBy;
      m.set(c.name, (m.get(c.name) ?? 0) + c.total);
    }

    const sumType = async (types: string[], field: 'debit' | 'credit' | 'cashOut') => {
      const agg = await this.prisma.transaction.aggregate({ where: { type: { in: types }, ...dateWhere }, _sum: { [field]: true } as any });
      return Number((agg._sum as any)[field]) || 0;
    };
    const truckDelay = await sumType(['truckDelay'], 'debit');
    const truckWeightDiff = await sumType(['truckWeightDiff'], 'debit');
    const customs = await sumType(['جمارك'], 'credit');
    // السلفة بتنزّل متبقي العطلة زي دفعة العطلة، فهي جزء منها.
    const driverExtras = await sumType(['driverDelay', 'driverAdvance', 'driverWeightDiff', 'driverTea'], 'cashOut');
    // ناولون فواتير البيع المربوطة بعربية — تكلفة شحن على العربية (نفس ربح كل عربية).
    const freightAgg = await this.prisma.transaction.aggregate({
      where: { type: FREIGHT_TX_TYPE, invoice: { kind: InvoiceKind.SALE, fake: false, pending: false, manifests: { some: {} } }, ...dateWhere },
      _sum: { cashOut: true, cashIn: true },
    });
    // + ناولون عمليات البيع الخارجي المربوطة بعربية — نفس المعاملة.
    const dealFreightAgg = await this.prisma.transaction.aggregate({
      where: { type: DEAL_FREIGHT_TX_TYPE, deal: { manifests: { some: {} } }, ...dateWhere },
      _sum: { cashOut: true, cashIn: true },
    });
    const contractorFreightAgg = await this.prisma.transaction.aggregate({
      where: { type: INVOICE_CONTRACTOR_FREIGHT_TYPE, invoice: { kind: InvoiceKind.SALE, fake: false, pending: false, manifests: { some: {} } }, ...dateWhere },
      _sum: { credit: true },
    });
    const invoiceFreight = (freightAgg._sum.cashOut || 0) - (freightAgg._sum.cashIn || 0) + (contractorFreightAgg._sum.credit || 0)
      + (dealFreightAgg._sum.cashOut || 0) - (dealFreightAgg._sum.cashIn || 0);

    const trips = await this.prisma.driverTrip.aggregate({
      where: date ? { departureDate: date } : {},
      _sum: { agreedFreight: true },
      _count: true,
    });
    const rent = trips._sum.agreedFreight || 0;

    const expenses = await this.expenseRows(from, to);
    const vehicleBy = new Map<string, number>();
    const warehouseBy = new Map<string, number>();
    for (const e of expenses) {
      const amt = this.portion(this.expenseAmount(e), e.activity, e.shippingPct, 'SHIPPING');
      if (!amt) continue;
      const ship = e.type === SHIPPING_EXPENSE_TX_TYPE;
      const m = ship || e.category?.vehicleLink ? vehicleBy : warehouseBy;
      const k = ship ? SHIP_KIND_LABEL[shipKindOf(e)] : e.category?.name ?? (e.type === 'مصروف مخزن' ? 'مصاريف مخزن (بدون بند)' : 'مصاريف (بدون بند)');
      m.set(k, (m.get(k) ?? 0) + amt);
    }

    const list = (m: Map<string, number>) =>
      [...m.entries()].map(([name, total]) => ({ name, total })).filter((x) => Math.abs(x.total) > 0.001).sort((a, b) => b.total - a.total);
    const total = (xs: { total: number }[]) => xs.reduce((s, x) => s + x.total, 0);

    const incomeCharges = list(incomeBy);
    const income = {
      charges: incomeCharges,
      chargesTotal: total(incomeCharges),
      truckDelay,
      truckWeightDiff,
    };
    const incomeTotal = income.chargesTotal + truckDelay + truckWeightDiff;

    const vehicleExpenses = list(vehicleBy);
    const purchaseCharges = list(purchaseChargesBy);
    const vehicleCosts = {
      rent,
      customs,
      loading: vehicleExpenses, // التحميل والشفتنة (وأي بند مربوط بعربية)
      loadingTotal: total(vehicleExpenses),
      driverExtras,              // عطلة وفرق وزن وشاي السائقين
      invoiceFreight,            // ناولون فواتير البيع المربوطة بعربية
      purchaseCharges,           // بنود شحن على فواتير الشراء
      purchaseChargesTotal: total(purchaseCharges),
    };
    const vehicleCostsTotal = rent + customs + vehicleCosts.loadingTotal + driverExtras + invoiceFreight + vehicleCosts.purchaseChargesTotal;

    if (Math.abs(cartonRecovery) > 0.001) warehouseBy.set(CARTON_RECOVERY_LABEL, -cartonRecovery);
    const warehouseExpenses = list(warehouseBy);
    const warehouseTotal = total(warehouseExpenses);

    return {
      income, incomeTotal,
      vehicleCosts, vehicleCostsTotal,
      warehouseExpenses, warehouseTotal,
      trips: trips._count,
      profit: incomeTotal - vehicleCostsTotal - warehouseTotal,
    };
  }

  /** ربح كل عربية لوحدها في الفترة (بتاريخ الكشف). */
  async vehicleProfits(from?: string, to?: string) {
    const date = this.range(from, to);
    const rows = await computeVehicleProfits(this.prisma, date ? { date } : {});
    const vehicles = rows.map((r) => ({
      id: r.id, no: r.no, date: r.date, clientName: r.clientName,
      vehicleNo: r.vehicleNo, trailerNo: r.trailerNo, vehicleLabel: r.vehicleLabel, driverName: r.driverName,
      invoice: r.invoice,
      deal: r.deal,
      revenue: r.revenueTotal,
      rent: r.rent.total,
      customs: r.customs.total,
      loading: r.vehicleExpenses.total,
      freight: r.freight.total,
      costs: r.costs,
      profit: r.profit,
      unassigned: r.unassignedCharges.reduce((s, c) => s + c.total, 0),
    }));
    const sum = (k: 'revenue' | 'rent' | 'customs' | 'loading' | 'freight' | 'costs' | 'profit') => vehicles.reduce((s, v) => s + v[k], 0);
    return {
      vehicles,
      totals: { revenue: sum('revenue'), rent: sum('rent'), customs: sum('customs'), loading: sum('loading'), freight: sum('freight'), costs: sum('costs'), profit: sum('profit') },
    };
  }

  private range(from?: string, to?: string) {
    if (!from && !to) return undefined;
    return {
      gte: from ? new Date(from) : undefined,
      lt: to ? new Date(new Date(to).getTime() + 86400000) : undefined,
    };
  }

  private saleInvoices(from?: string, to?: string) {
    const date = this.range(from, to);
    return this.prisma.invoice.findMany({
      where: { kind: InvoiceKind.SALE, fake: false, pending: false, ...(date ? { date } : {}) },
      select: { date: true, party: { select: { uid: true, name: true } }, items: { select: { qty: true, price: true, product: { select: { uid: true, name: true, unit: true } } } } },
    });
  }

  // أكتر صنف شغّال — best-selling products by quantity and revenue (sales).
  async topProducts(from?: string, to?: string, limit = 20) {
    const invoices = await this.saleInvoices(from, to);
    const byProduct = new Map<string, { name: string; unit: string | null; qty: number; revenue: number }>();
    for (const inv of invoices) {
      for (const it of inv.items) {
        const key = it.product?.uid ?? '—';
        const cur = byProduct.get(key) ?? { name: it.product?.name ?? '—', unit: it.product?.unit ?? null, qty: 0, revenue: 0 };
        cur.qty += it.qty;
        cur.revenue += it.qty * it.price;
        byProduct.set(key, cur);
      }
    }
    return [...byProduct.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, limit);
  }

  // أكتر عميل/مورد شغّال — parties ranked by total value and invoice count.
  async topParties(kind: InvoiceKind, from?: string, to?: string, limit = 20) {
    const date = this.range(from, to);
    const invoices = await this.prisma.invoice.findMany({
      where: { kind, fake: false, pending: false, ...(date ? { date } : {}) },
      select: { party: { select: { uid: true, name: true } }, items: { select: { qty: true, price: true } } },
    });
    const byParty = new Map<string, { name: string; total: number; count: number }>();
    for (const inv of invoices) {
      const key = inv.party?.uid ?? '—';
      const total = inv.items.reduce((s, it) => s + it.qty * it.price, 0);
      const cur = byParty.get(key) ?? { name: inv.party?.name ?? '—', total: 0, count: 0 };
      cur.total += total;
      cur.count += 1;
      byParty.set(key, cur);
    }
    return [...byParty.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);
  }

  // أكتر وقت اشتغل فيه المخزن — sales activity by month and by day-of-week.
  async busiest(from?: string, to?: string) {
    const invoices = await this.saleInvoices(from, to);
    const byMonth = new Map<string, { total: number; count: number }>();
    const dow = Array.from({ length: 7 }, () => ({ total: 0, count: 0 }));
    const DOW_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    for (const inv of invoices) {
      const total = inv.items.reduce((s, it) => s + it.qty * it.price, 0);
      const d = new Date(inv.date);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const cm = byMonth.get(m) ?? { total: 0, count: 0 };
      cm.total += total; cm.count += 1;
      byMonth.set(m, cm);
      const w = d.getDay();
      dow[w].total += total; dow[w].count += 1;
    }
    const months = [...byMonth.entries()].map(([month, v]) => ({ month, ...v })).sort((a, b) => a.month.localeCompare(b.month));
    const weekdays = dow.map((v, i) => ({ day: DOW_NAMES[i], ...v }));
    const peakMonth = [...months].sort((a, b) => b.total - a.total)[0] ?? null;
    const peakDay = [...weekdays].sort((a, b) => b.total - a.total)[0] ?? null;
    return { months, weekdays, peakMonth, peakDay };
  }

  // عملاء بقالهم فترة ما اشتغلوش — clients who transacted before but not in the last N days.
  async inactiveClients(minDays = 45) {
    const clients = await this.prisma.party.findMany({
      where: { role: 'CLIENT', hidden: false },
      select: { id: true, uid: true, name: true },
    });
    if (!clients.length) return [];
    const acts = await this.prisma.transaction.groupBy({
      by: ['partyId'],
      _max: { date: true },
      where: { partyId: { in: clients.map((c) => c.id) } },
    });
    const lastById = new Map(acts.map((a) => [a.partyId, a._max.date]));
    const now = Date.now();
    return clients
      .map((c) => {
        const last = lastById.get(c.id) ?? null;
        const daysSince = last ? Math.floor((now - new Date(last).getTime()) / 86400000) : null;
        return { id: c.uid, name: c.name, lastActivity: last, daysSince };
      })
      .filter((r) => r.daysSince != null && r.daysSince >= minDays)
      .sort((a, b) => (b.daysSince || 0) - (a.daysSince || 0));
  }

  // Headline totals for the period — التجارة (بضاعة) بس.
  //
  // النشاطين بيمرّوا على نفس جدول الفواتير: بنود البضاعة نشاط التجارة، وبنود الخدمات
  // (`Product.service` — ناولون/تحميل/شفتنة…) نشاط الشحن. من غير الفصل ده الناولون
  // بيتجمّع مع البضاعة، فالمشتريات تطلع منفوخة والفرق بينها وبين المبيعات ملوش معنى.
  // `sales`/`purchases` هنا بضاعة بس؛ بنود الخدمات بترجع في `services` وتفصيلها في
  // shippingSummary(). أي حاسب تاني (الداشبورد، profitLoss) بياخد أرقام التجارة صح.
  async summary(from?: string, to?: string) {
    // مستحقات التصفية الثابتة جزء من تكلفة الأصناف — تتحدّث الأول عشان تعديلات الفواتير توصل
    await this.settlement.syncAllFixed();
    const date = this.range(from, to);
    const invoices = await this.prisma.invoice.findMany({
      where: { fake: false, pending: false, ...(date ? { date } : {}) },
      select: {
        kind: true,
        items: { select: { qty: true, price: true, freight: true, tea: true, product: { select: { service: true } } } },
      },
    });
    let sales = 0, purchases = 0, salesCount = 0, purchasesCount = 0;
    // الناولون الداخلي والشاي على بنود الشراء — تكاليف بتتضاف على تكلفة الصنف (landed cost).
    let addedCosts = 0;
    // بنود الخدمات: على فاتورة البيع = محصّل من العميل، وعلى الشراء = مدفوع.
    let servicesCollected = 0, servicesPaid = 0;
    for (const inv of invoices) {
      let goods = 0, services = 0, extra = 0;
      for (const it of inv.items) {
        if (it.product?.service) services += it.qty * it.price;
        else goods += it.qty * it.price;
        extra += (it.freight || 0) + (it.tea || 0);
      }
      if (inv.kind === InvoiceKind.SALE) {
        sales += goods; salesCount += 1; servicesCollected += services;
      } else {
        purchases += goods; purchasesCount += 1; servicesPaid += services; addedCosts += extra;
      }
    }
    // بنود الشحن في جدولها المنفصل — نفس معاملة الأصناف الخدمية القديمة.
    const charges = await this.prisma.invoiceCharge.findMany({
      where: { invoice: { fake: false, pending: false, ...(date ? { date } : {}) } },
      select: { qty: true, price: true, invoice: { select: { kind: true } } },
    });
    for (const c of charges) {
      if (c.invoice.kind === InvoiceKind.SALE) servicesCollected += c.qty * c.price;
      else servicesPaid += c.qty * c.price;
    }
    const returns = await this.prisma.return.findMany({
      where: date ? { date } : {},
      select: { kind: true, items: { select: { qty: true, price: true, product: { select: { service: true } } } } },
    });
    let salesReturns = 0, purchaseReturns = 0;
    for (const r of returns) {
      const total = r.items.reduce((s, it) => (it.product?.service ? s : s + it.qty * it.price), 0);
      if (r.kind === InvoiceKind.SALE) salesReturns += total; else purchaseReturns += total;
    }
    // المكسب = البضاعة طلعت بكام − جت بكام (آخر سعر شراء)، مش مبيعات الفترة − مشترياتها.
    const costing = await this.goodsCosting(from, to);
    const pendingNet = costing.pendingSales - costing.pendingReturns;
    const goodsCost = costing.cogs - costing.returnsCost;
    return {
      goodsCost, pendingNet, salesAwaitingPurchase: costing.salesAwaitingPurchase,
      sales, purchases, salesCount, purchasesCount,
      salesReturns, purchaseReturns,
      addedCosts,
      // تكلفة البضاعة الحقيقية عليك = سعر الشراء + الناولون الداخلي + الشاي
      landedPurchases: purchases + addedCosts,
      netSales: sales - salesReturns,
      grossProfit: (sales - salesReturns - pendingNet) - goodsCost,
      services: { collected: servicesCollected, paid: servicesPaid },
    };
  }

  // الأرباح والخسائر = ربح التجارة + ربح الشحن − التسويات النقدية − نصيب أسماء التصفية.
  // مبنية من التقريرين نفسهم، فالرقم دايماً بيطابقهم: كل مصروف بيتقسم على النشاطين
  // بنسبته، وأي تعديل في حساب تقرير بيوصل هنا لوحده.
  async profitLoss(from?: string, to?: string) {
    const trade = await this.tradeReport(from, to);
    const ship = await this.shippingSummary(from, to);
    const date = this.range(from, to);
    // تسوية نقدية — تتخصم من الصافي في الآخر
    const settleAgg = await this.prisma.transaction.aggregate({
      where: { type: 'تسوية نقدية', ...(date ? { date } : {}) },
      _sum: { cashOut: true, cashIn: true },
    });
    const settlement = (settleAgg._sum.cashOut || 0) - (settleAgg._sum.cashIn || 0);
    // نصيب أسماء التصفية برأس المال من صافي ربح فواتيرهم — بيتخصم من الصافي (والخسارة بترجع)
    const sharesAgg = await this.prisma.transaction.aggregate({
      where: { type: LEDGER_TYPES.share, ...(date ? { date } : {}) },
      _sum: { credit: true, debit: true },
    });
    const partnerShares = (sharesAgg._sum.credit || 0) - (sharesAgg._sum.debit || 0);
    // تسوية حساب (له/عليه بدون خزنة): «عليه» مكسب و«له» خسارة. الحساب بالدولار بسعر
    // الوكيل في تاريخها.
    const adjTxs = await this.prisma.transaction.findMany({
      where: { type: 'تسوية', ...(date ? { date } : {}) },
      select: { date: true, debit: true, credit: true, party: { select: { currency: true } } },
    });
    const adjRates = adjTxs.some((t) => t.party?.currency === 'USD') ? await agentRates(this.prisma as any) : [];
    let accountAdjustments = 0;
    for (const t of adjTxs) {
      const rate = t.party?.currency === 'USD' ? rateAtDate(adjRates, t.date) ?? 0 : 1;
      accountAdjustments += ((t.debit || 0) - (t.credit || 0)) * rate;
    }
    return {
      trade: {
        netSales: trade.netSales,
        cost: trade.cost + trade.goodsExpenses,
        grossProfit: trade.grossProfit,
        sellingCosts: trade.saleFreight + trade.commissions,
        discounts: trade.discountsEarned - trade.discountsGiven,
        expenses: trade.expenses,
        stockAdjustments: trade.stockAdjustments,
        purchaseReturnsDiff: trade.purchaseReturnsDiff,
        profit: trade.netProfit,
      },
      shipping: {
        income: ship.incomeTotal,
        vehicleCosts: ship.vehicleCostsTotal,
        expenses: ship.warehouseTotal,
        profit: ship.profit,
      },
      settlement,
      partnerShares,
      accountAdjustments,
      netProfit: trade.netProfit + ship.profit - settlement - partnerShares + accountAdjustments,
      unpricedAdjustments: trade.unpricedAdjustments,
      salesAwaitingPurchase: ((trade as any).salesAwaitingPurchase as number | undefined) ?? 0,
      dealsWithoutRate: trade.dealsWithoutRate,
    };
  }

  // مصاريف بمجموعتين رئيسيتين (مصاريف مخزن / مصاريف خارجية) وجوه كل مجموعة بنود.
  // بتوحّد المصادر: مصاريف الحركة اليومية + ناولون/شاي الفواتير + ناولون السائقين — كله
  // بيتجمّع تحت نفس البند حسب نوع الحركة أو البند المختار.
  async expensesByCategory(from?: string, to?: string) {
    const date = this.range(from, to);
    // نوع الحركة (لو مالوش بند مختار) → { المجموعة، اسم البند الافتراضي }
    const TYPE_MAP: Record<string, { group: 'WAREHOUSE' | 'EXTERNAL'; name: string }> = {
      'مصروف مخزن': { group: 'WAREHOUSE', name: 'مصاريف مخزن (غير مصنّف)' },
      'ناولون': { group: 'EXTERNAL', name: 'ناولون داخلي' },
      'ناولون مقاول': { group: 'EXTERNAL', name: 'ناولون داخلي' },
      [INVOICE_CONTRACTOR_FREIGHT_TYPE]: { group: 'EXTERNAL', name: 'ناولون داخلي' },
      'شاي': { group: 'EXTERNAL', name: 'شاي' },
      'driverFreight': { group: 'EXTERNAL', name: 'ناولون خارجي' },
      'ناولون سائق على مورد': { group: 'EXTERNAL', name: 'ناولون خارجي' },
      'ناولون خارجي': { group: 'EXTERNAL', name: 'ناولون خارجي' },
      'مصروف بضاعة': { group: 'EXTERNAL', name: 'مصاريف بضاعة' },
      'مصروف': { group: 'EXTERNAL', name: 'مصاريف عامة' },
      [SHIPPING_EXPENSE_TX_TYPE]: { group: 'EXTERNAL', name: 'مصاريف شحن' },
      'تسوية نقدية': { group: 'EXTERNAL', name: 'تسويات' },
    };
    const rows = await this.prisma.transaction.findMany({
      where: {
        ...(date ? { date } : {}),
        OR: [{ type: { in: Object.keys(TYPE_MAP) } }, { categoryId: { not: null } }],
      },
      select: {
        type: true, cashOut: true, cashIn: true, credit: true, debit: true, freightInvoiceId: true,
        invoice: { select: { kind: true } },
        category: { select: { name: true, group: true } },
      },
    });

    type Group = 'WAREHOUSE' | 'EXTERNAL' | 'GOODS';
    const groups: Record<Group, Map<string, number>> = { WAREHOUSE: new Map(), EXTERNAL: new Map(), GOODS: new Map() };
    for (const r of rows) {
      const fallback = TYPE_MAP[r.type];
      // المحمّل على تكلفة الصنف (ناولون وشاي فاتورة الشراء، مصروف البضاعة الموزّع، والناولون
      // الداخلي المربوط بصنف) داخل تكلفة البضاعة — بيظهر لوحده وبره إجمالي المصاريف.
      const loaded = r.freightInvoiceId != null || r.type === 'مصروف بضاعة'
        || ((r.type === 'ناولون' || r.type === 'شاي' || r.type === INVOICE_CONTRACTOR_FREIGHT_TYPE) && r.invoice?.kind === InvoiceKind.PURCHASE);
      // البند المختار له الأولوية؛ لو مفيش، نرجع لنوع الحركة.
      const g: Group | undefined = loaded ? 'GOODS' : (r.category?.group as 'WAREHOUSE' | 'EXTERNAL' | undefined) ?? fallback?.group;
      const name = r.category?.name ?? fallback?.name;
      if (!g || !name) continue;
      // الناولون على حساب مورد مصروف بدون حركة خزنة، فقيمته في حساب المورد.
      const amt = r.type === 'ناولون سائق على مورد' || r.type === 'ناولون مقاول' || r.type === INVOICE_CONTRACTOR_FREIGHT_TYPE
        || (r.type === SHIPPING_EXPENSE_TX_TYPE && !r.cashOut && !r.cashIn) // تحميل أو شفتنة على حساب بدون خزنة
        ? (Number(r.credit) || 0) - (Number(r.debit) || 0)
        : (Number(r.cashOut) || 0) - (Number(r.cashIn) || 0);
      groups[g].set(name, (groups[g].get(name) ?? 0) + amt);
    }

    const build = (key: Group, label: string) => {
      const items = [...groups[key].entries()]
        .map(([name, total]) => ({ name, total }))
        .filter((x) => Math.abs(x.total) > 0.001)
        .sort((a, b) => b.total - a.total);
      return { key, label, total: items.reduce((s, x) => s + x.total, 0), items };
    };
    const list = [build('WAREHOUSE', 'مصاريف مخزن'), build('EXTERNAL', 'مصاريف خارجية')];
    const goods = build('GOODS', 'محمّل على تكلفة البضاعة');
    return { total: list.reduce((s, g) => s + g.total, 0), groups: goods.items.length ? [...list, goods] : list };
  }

  // أكتر فترة اشتغل فيها عميل/مورد/صنف معيّن — للـ Peak (اختيار جهة وشوف نشاطها الشهري).
  async busiestFor(type: 'client' | 'supplier' | 'product', id: string, from?: string, to?: string) {
    const date = this.range(from, to);
    let invoices: { date: Date; items: { qty: number; price: number }[] }[] = [];
    if (type === 'product') {
      invoices = await this.prisma.invoice.findMany({
        where: { kind: InvoiceKind.SALE, fake: false, pending: false, ...(date ? { date } : {}), items: { some: { product: { uid: id } } } },
        select: { date: true, items: { where: { product: { uid: id } }, select: { qty: true, price: true } } },
      });
    } else {
      const kind = type === 'supplier' ? InvoiceKind.PURCHASE : InvoiceKind.SALE;
      invoices = await this.prisma.invoice.findMany({
        where: { kind, fake: false, pending: false, party: { uid: id }, ...(date ? { date } : {}) },
        select: { date: true, items: { select: { qty: true, price: true } } },
      });
    }
    const byMonth = new Map<string, { total: number; count: number }>();
    for (const inv of invoices) {
      const total = inv.items.reduce((s, it) => s + it.qty * it.price, 0);
      const d = new Date(inv.date);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const cur = byMonth.get(m) ?? { total: 0, count: 0 };
      cur.total += total; cur.count += 1;
      byMonth.set(m, cur);
    }
    const months = [...byMonth.entries()].map(([month, v]) => ({ month, ...v })).sort((a, b) => a.month.localeCompare(b.month));
    const peak = [...months].sort((a, b) => b.total - a.total)[0] ?? null;
    return { months, peak };
  }

  /**
   * أرصدة الحسابات في تاريخ (`asOf` شامل اليوم نفسه، من غيره = لحد النهارده):
   *  - كل الأطراف بما فيها المؤرشفة لو عليها أو ليها رصيد (الأرشيف بيخفي الاسم بس،
   *    والفلوس لسه قايمة).
   *  - الطرف الدولاري بقيمته بالجنيه من دورة الدولار لحد التاريخ، وغير المسعّر بآخر
   *    سعر لحد التاريخ. من غير أي سعر = بالدولار بس وبره الإجمالي (unconverted).
   *  - الطرفين المربوطين (عميل↔مورد) سطر واحد لو نفس العملة — زي كشفهم المدمج.
   *  - الخزن (الدولار بسعر الوكيل في التاريخ)، ووكلاء الدولار، وقيمة المخزون بمتوسط
   *    سعر الشراء المرجّح في التاريخ.
   * حسابات التصفية بتتبني الأول عشان أي تعديل فاتورة يوصل لرصيد الاسم.
   */
  async accountBalances(asOf?: string) {
    await this.settlement.syncAllFixed();
    if (asOf && Number.isNaN(new Date(asOf).getTime())) throw new BadRequestException('التاريخ غير صحيح');
    const before = asOf ? new Date(new Date(asOf).getTime() + 86400000) : undefined;
    const dateWhere = before ? { date: { lt: before } } : {};

    // ── الأطراف ─────────────────────────────────────────────────────────────
    const parties = await this.prisma.party.findMany({
      select: { id: true, uid: true, name: true, role: true, currency: true, opening: true, hidden: true, linkedPartyId: true },
    });
    const sums = await this.prisma.transaction.groupBy({
      by: ['partyId'],
      where: { partyId: { not: null }, ...dateWhere },
      _sum: { debit: true, credit: true },
    });
    const raw = new Map<number, number>(parties.map((p) => [p.id, Number(p.opening) || 0]));
    for (const s of sums) if (s.partyId != null) raw.set(s.partyId, (raw.get(s.partyId) ?? 0) + (s._sum.debit || 0) - (s._sum.credit || 0));

    const fifo = await this.balances.usdFifo(before);
    const agentRateList = (await this.prisma.dollarAgentTx.findMany({
      where: { type: 'USD_OUT', exchangeRate: { gt: 0 }, ...dateWhere },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
      select: { exchangeRate: true },
    })).map((a) => a.exchangeRate);
    const agentRate = agentRateList.length ? agentRateList[agentRateList.length - 1] : 0;

    const byId = new Map(parties.map((p) => [p.id, p]));
    const used = new Set<number>();
    type Row = {
      id: string; name: string; role: string; roles: string[]; currency: 'EGP' | 'USD';
      balance: number; egp: number | null; unpricedUsd: number; rate: number;
      archived: boolean; linkedName: string | null; holders?: { id: string; name: string; egp: number | null; balance: number }[];
    };
    const valueOf = (pid: number) => {
      const p = byId.get(pid)!;
      const bal = raw.get(pid) ?? 0;
      if (p.currency !== 'USD') return { balance: bal, egp: bal, unpricedUsd: 0, rate: 0 };
      const f = fifo.byParty.get(pid);
      const rate = f?.lastRate || agentRate;
      if (Math.abs(bal) < 0.005) return { balance: bal, egp: 0, unpricedUsd: 0, rate };
      if (!f || !rate) return { balance: bal, egp: null, unpricedUsd: f?.unpricedUsd ?? 0, rate: 0 };
      return { balance: bal, egp: f.egpBalance, unpricedUsd: f.unpricedUsd, rate: Math.abs(f.usdBalance) > 1e-9 ? f.egpBalance / f.usdBalance : rate };
    };
    const rows: Row[] = [];
    for (const p of parties) {
      if (used.has(p.id)) continue;
      used.add(p.id);
      // الربط: p.linkedPartyId بيشاور على الطرف التاني، أو طرف تاني بيشاور عليه.
      const partnerId = p.linkedPartyId ?? parties.find((q) => q.linkedPartyId === p.id)?.id ?? null;
      const partner = partnerId != null && !used.has(partnerId) ? byId.get(partnerId)! : null;
      const v = valueOf(p.id);
      if (partner && partner.currency === p.currency) {
        used.add(partner.id);
        const w = valueOf(partner.id);
        rows.push({
          id: p.uid, name: `${p.name} / ${partner.name}`, role: p.role, roles: [p.role, partner.role], currency: p.currency,
          balance: v.balance + w.balance,
          egp: v.egp == null || w.egp == null ? null : v.egp + w.egp,
          unpricedUsd: v.unpricedUsd + w.unpricedUsd, rate: v.rate || w.rate,
          archived: p.hidden && partner.hidden, linkedName: partner.name,
        });
        continue;
      }
      // ربط بعملتين مختلفتين (قديم، قبل منعه): كل طرف سطر لوحده — مايتجمعش دولار على جنيه.
      rows.push({
        id: p.uid, name: p.name, role: p.role, roles: [p.role], currency: p.currency, ...v,
        archived: p.hidden, linkedName: null,
      });
    }

    // أصحاب العهد سطر واحد «العهدة»، وتفصيلهم جوّاه.
    const persons = rows.filter((r) => r.role === 'PERSON' && r.roles.length === 1);
    const others = rows.filter((r) => !(r.role === 'PERSON' && r.roles.length === 1));
    const live = (r: Row) => Math.abs(r.balance) >= 0.005;
    const personsLive = persons.filter(live);
    const accounts = others.filter((r) => live(r) || !r.archived);
    // سطر العهدة لو فيه صاحب عهدة عليه أو له رصيد — حتى لو الأرصدة بتلغي بعضها.
    if (personsLive.length) {
      const unconverted = personsLive.some((h) => h.egp == null);
      accounts.push({
        id: '__custody__', name: 'العهدة', role: 'PERSON', roles: ['PERSON'], currency: 'EGP',
        balance: personsLive.reduce((s, h) => s + (h.egp ?? 0), 0),
        egp: personsLive.reduce((s, h) => s + (h.egp ?? 0), 0),
        unpricedUsd: 0, rate: 0, archived: false, linkedName: null,
        holders: personsLive.map((h) => ({ id: h.id, name: h.name, egp: h.egp, balance: h.balance })),
        ...(unconverted ? { unconvertedHolders: true } : {}),
      } as Row);
    }

    // ── الخزن ──────────────────────────────────────────────────────────────
    const treasuries = await this.prisma.treasuryAccount.findMany({ select: { id: true, uid: true, name: true, currency: true, opening: true } });
    const [t1, t2] = await Promise.all([
      this.prisma.transaction.groupBy({ by: ['treasuryId'], where: { treasuryId: { not: null }, ...dateWhere }, _sum: { cashIn: true, cashOut: true } }),
      this.prisma.transaction.groupBy({ by: ['treasuryId2'], where: { treasuryId2: { not: null }, ...dateWhere }, _sum: { cashIn2: true, cashOut2: true } }),
    ]);
    const cash = new Map<number, number>(treasuries.map((t) => [t.id, Number(t.opening) || 0]));
    for (const s of t1) if (s.treasuryId != null) cash.set(s.treasuryId, (cash.get(s.treasuryId) ?? 0) + (s._sum.cashIn || 0) - (s._sum.cashOut || 0));
    for (const s of t2) if (s.treasuryId2 != null) cash.set(s.treasuryId2, (cash.get(s.treasuryId2) ?? 0) + (s._sum.cashIn2 || 0) - (s._sum.cashOut2 || 0));
    const treasuryRows = treasuries.map((t) => {
      const balance = cash.get(t.id) ?? 0;
      const isUsd = t.currency === 'USD';
      return {
        id: t.uid, name: t.name, currency: t.currency, balance,
        egp: !isUsd ? balance : agentRate ? balance * agentRate : (Math.abs(balance) < 0.005 ? 0 : null),
        rate: isUsd ? agentRate : 0,
      };
    }).filter((t) => Math.abs(t.balance) >= 0.005);

    // ── وكلاء الدولار: جنيه اتسلّم لهم ولسه ما اتحولش دولار ─────────────────────
    const agentTxs = await this.prisma.dollarAgentTx.findMany({
      where: dateWhere,
      select: { type: true, egpAmount: true, usdAmount: true, exchangeRate: true, agent: { select: { uid: true, name: true } } },
    });
    const agentMap = new Map<string, { id: string; name: string; balance: number }>();
    for (const a of agentTxs) {
      const row = agentMap.get(a.agent.uid) ?? { id: a.agent.uid, name: a.agent.name, balance: 0 };
      if (a.type === 'EGP_IN') row.balance += a.egpAmount;
      else if (a.type === 'USD_OUT') row.balance -= a.usdAmount * a.exchangeRate;
      else if (a.type === 'SETTLE') row.balance -= a.egpAmount;
      agentMap.set(a.agent.uid, row);
    }
    const agents = [...agentMap.values()].filter((a) => Math.abs(a.balance) >= 0.005);

    // ── المخزون: الكمية في التاريخ × متوسط سعر الشراء المرجّح في التاريخ ─────────
    const inventory = await this.inventoryAt(before);

    return { asOf: asOf ?? null, accounts, treasuries: treasuryRows, agents, inventory, agentRate };
  }

  // قيمة المخزون في تاريخ لكل مخزن. نفس قواعد رصيد المخزن (computeStock): الفواتير
  // الحقيقية غير المعلقة والمرتجعات والتسويات والإعارة. الإعارة: البضاعة الراجعة بتاريخ
  // رجوعها (LoanReturn)، والإعارة القديمة من غير سجل رجوع بكميتها الراجعة.
  private async inventoryAt(before?: Date) {
    const lt = before ? { lt: before } : undefined;
    const [items, rets, adjs, loans, products, warehouses] = await Promise.all([
      this.prisma.invoiceItem.findMany({
        where: { invoice: { fake: false, pending: false, ...(lt ? { date: lt } : {}) }, product: { service: false } },
        select: { productId: true, qty: true, invoice: { select: { kind: true, warehouseId: true } } },
      }),
      this.prisma.returnItem.findMany({
        where: { product: { service: false }, ...(lt ? { return: { date: lt } } : {}) },
        select: { productId: true, qty: true, return: { select: { kind: true, warehouseId: true } } },
      }),
      this.prisma.adjustment.findMany({ where: lt ? { date: lt } : {}, select: { productId: true, warehouseId: true, qty: true } }),
      this.prisma.loan.findMany({
        where: lt ? { date: lt } : {},
        select: { productId: true, warehouseId: true, qty: true, returnedQty: true, returns: { select: { date: true, qty: true, returnType: true } } },
      }),
      this.prisma.product.findMany({ where: { service: false }, select: { id: true, price: true } }),
      this.prisma.warehouse.findMany({ select: { id: true, uid: true, name: true } }),
    ]);
    const qty = new Map<string, number>(); // `${productId}:${warehouseId}`
    const add = (pid: number, wid: number, q: number) => { const k = `${pid}:${wid}`; qty.set(k, (qty.get(k) ?? 0) + q); };
    for (const it of items) add(it.productId, it.invoice.warehouseId, it.invoice.kind === 'PURCHASE' ? it.qty : -it.qty);
    for (const it of rets) add(it.productId, it.return.warehouseId, it.return.kind === 'SALE' ? it.qty : -it.qty);
    for (const a of adjs) add(a.productId, a.warehouseId, a.qty);
    for (const l of loans) {
      const goods = l.returns.filter((r) => r.returnType === 'GOODS');
      const back = !before ? (l.returnedQty ?? 0)
        : goods.length ? goods.filter((r) => r.date < before).reduce((s, r) => s + r.qty, 0)
        : (l.returnedQty ?? 0);
      add(l.productId, l.warehouseId, back - l.qty);
    }

    // نفس تاريخ الأطراف: فاتورة دولار اتسعّرت من الوكيل بعد التاريخ تدخل بالمتوسط وقتها،
    // وإلا المخزون كان بيتقيّم بأسعار لاحقة والمركز مايتوازنش.
    const fifo = await this.balances.usdFifo(before);
    const priceOf = new Map(products.map((p) => [p.id, p.price]));
    const unit = new Map<number, number>();
    const unitOf = async (pid: number) => {
      if (!unit.has(pid)) {
        const c = await this.balances.saleCosting(pid, fifo);
        const avg = before ? c.avgBefore(before) : c.avg;
        const manual = priceOf.get(pid) ?? 0;
        // السعر اليدوي للصنف اللي مالوش أي فاتورة شراء بس. صنف رصيده قبل أول شراء
        // (تسوية بالزيادة مثلاً) بيتقيّم بأول شراء بعده — نفس قاعدة البيع قبل الشراء.
        unit.set(pid, avg ?? (c.hasPurchases ? (before ? c.costAt(before) ?? 0 : 0) : (manual > 0 ? manual : 0)));
      }
      return unit.get(pid)!;
    };
    const byWh = new Map<number, number>();
    const negByWh = new Map<number, number>();
    for (const [k, q] of qty) {
      if (Math.abs(q) < 1e-9) continue;
      const [pid, wid] = k.split(':').map(Number);
      if (!priceOf.has(pid)) continue;
      // رصيد سالب (بيع قبل الشراء) مالوش قيمة — نفس warehouseStock. بيتعدّ بس عشان التنبيه.
      if (q < 0) { negByWh.set(wid, (negByWh.get(wid) ?? 0) + 1); continue; }
      byWh.set(wid, (byWh.get(wid) ?? 0) + q * (await unitOf(pid)));
    }
    const list = warehouses
      .map((w) => ({ id: w.uid, name: w.name, value: byWh.get(w.id) ?? 0, negativeItems: negByWh.get(w.id) ?? 0 }))
      .filter((w) => Math.abs(w.value) >= 0.005 || w.negativeItems > 0);
    return { total: list.reduce((s, w) => s + w.value, 0), warehouses: list };
  }

  // أرصدة العُهَد — كل شخص (PERSON) شايل فلوس عهدة/أمانة وكام لسه عليه.
  async custodyBalances() {
    const persons = await this.prisma.party.findMany({
      where: { role: 'PERSON' },
      select: { id: true, uid: true, name: true, opening: true },
    });
    if (!persons.length) return { total: 0, holders: [] };
    const agg = await this.prisma.transaction.groupBy({
      by: ['partyId'],
      _sum: { debit: true, credit: true },
      where: { partyId: { in: persons.map((p) => p.id) } },
    });
    const byId = new Map(agg.map((a) => [a.partyId, (a._sum.debit || 0) - (a._sum.credit || 0)]));
    const holders = persons
      .map((p) => ({ id: p.uid, name: p.name, balance: (p.opening || 0) + (byId.get(p.id) || 0) }))
      .filter((h) => Math.abs(h.balance) > 0.001)
      .sort((a, b) => b.balance - a.balance);
    const total = holders.reduce((s, h) => s + h.balance, 0);
    return { total, holders };
  }

  // مصاريف المخزن — تفصيل مصاريف كل مخزن (إيجار/مرتبات/تحميل/تخليص...) خلال الفترة.
  async warehouseExpenses(from?: string, to?: string) {
    const date = this.range(from, to);
    const rows = await this.prisma.transaction.findMany({
      where: { type: 'مصروف مخزن', ...(date ? { date } : {}) },
      select: {
        date: true, cashOut: true, cashIn: true, note: true,
        warehouse: { select: { uid: true, name: true } },
        category: { select: { name: true } },
      },
      orderBy: { date: 'desc' },
    });
    const byWarehouse = new Map<string, { name: string; total: number; byCategory: Map<string, number> }>();
    for (const r of rows) {
      const key = r.warehouse?.uid ?? '—';
      const amt = (Number(r.cashOut) || 0) - (Number(r.cashIn) || 0);
      const cur = byWarehouse.get(key) ?? { name: r.warehouse?.name ?? '—', total: 0, byCategory: new Map() };
      cur.total += amt;
      const cat = r.category?.name ?? 'أخرى';
      cur.byCategory.set(cat, (cur.byCategory.get(cat) ?? 0) + amt);
      byWarehouse.set(key, cur);
    }
    const warehouses = [...byWarehouse.entries()]
      .map(([id, v]) => ({ id, name: v.name, total: v.total, categories: [...v.byCategory.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total) }))
      .sort((a, b) => b.total - a.total);
    const total = warehouses.reduce((sm, w) => sm + w.total, 0);
    return { total, warehouses };
  }
}
