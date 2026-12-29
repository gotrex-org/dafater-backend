import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { INVOICE_CONTRACTOR_FREIGHT_TYPE } from './activity';
import { isCartonName } from './cartons-account';

/** نوع حركة الناولون الداخلي على سطر الفاتورة (يُدفع نقداً من خزنة). */
export const FREIGHT_TX_TYPE = 'ناولون';
/** نوع حركة الناولون على سطر عملية البيع الخارجي — نفس معاملة ناولون فاتورة البيع. */
export const DEAL_FREIGHT_TX_TYPE = 'ناولون خارجي';

/** مصروف على عربية من صرف النقدية ← جهة «شحن» (`Transaction.shipKind`). */
export const SHIPPING_EXPENSE_TX_TYPE = 'مصروف شحن';
export const SHIP_KINDS = ['LOADING', 'SHIFTING', 'EVICTION', 'OTHER'] as const;
export type ShipKind = (typeof SHIP_KINDS)[number];
export const SHIP_KIND_LABEL: Record<ShipKind, string> = {
  LOADING: 'تحميل', SHIFTING: 'شفتنة', EVICTION: 'تطريد', OTHER: 'مصاريف',
};

/**
 * بند «شفتنة» على العميل (فاتورة بيع أو بيع خارجي). قرار المالك 2026-12-29: لو العربية عليها شفتنة في
 * كشفها (shiftCartons) فالبند إيراد لها قدام تكلفة الكراتين والعمالة. غير كده (الحركات القديمة، كراتينها
 * اتدفعت مصاريف مخزن) بينزل من مصاريف المخزن في تقرير الشحن زي قرار 2026-12-26.
 * بند شفتنة على فاتورة شراء تكلفة زي ما هو.
 */
export const isCartonRecovery = (name: string | null | undefined, kind?: string | null) =>
  kind !== 'PURCHASE' && isCartonName(name);
/** نوع مصروف العربية: من shipKind، وللمصروفات القديمة (مصروف مخزن على بند مربوط بعربية) من اسم البند. */
export function shipKindOf(t: { shipKind?: string | null; category?: { name: string } | null }): ShipKind {
  if (t.shipKind && (SHIP_KINDS as readonly string[]).includes(t.shipKind)) return t.shipKind as ShipKind;
  const n = (t.category?.name ?? '').trim();
  if (n.includes('تحميل')) return 'LOADING';
  if (n.includes('شفتنة')) return 'SHIFTING';
  if (n.includes('تطريد')) return 'EVICTION';
  return 'OTHER';
}

/**
 * ربح العربية — قسم «تكاليف الشحن» في كشف العربية، وتقرير ربح كل عربية.
 *
 *   ربح العربية = بنود الشحن على العملاء − (الإيجار + الجمرك والتخليص + التحميل + الشفتنة + الناولون)
 *
 *  - بنود الشحن: سطور InvoiceCharge المربوطة بالعربية صراحةً، + البنود غير المربوطة على
 *    فاتورة العربية لو الفاتورة عليها عربية واحدة بس (الحالة الغالبة). لو الفاتورة عليها
 *    أكتر من عربية، البنود غير المربوطة بترجع في `unassignedCharges` لحد ما تتربط.
 *  - الإيجار: `agreedFreight` لرحلات كشف السائقين على العربية.
 *  - الجمرك والتخليص: حركات «جمارك» على العربية (مترحّلة على حساب مكتب التخليص).
 *  - التحميل والشفتنة: مصروفات مربوطة بالعربية على بند `vehicleLink`. أي مصروف تاني
 *    مربوط بالعربية بيرجع في `otherExpenses` للعرض بس، ومش داخل في الربح.
 *  - الناولون: حركات «ناولون» المتسجلة على فاتورة البيع المربوطة بالعربية — بتتخصم
 *    تلقائي أول ما الفاتورة تتربط. لو الفاتورة عليها أكتر من عربية، بيتقسم بالتساوي.
 *
 * العربية ممكن تتربط بعملية بيع خارجي بدل الفاتورة: بنود شحنها (DealCharge) بتتحسب
 * بنفس القواعد، وناولونها حركات «ناولون خارجي».
 */
export async function computeVehicleProfits(prisma: PrismaService, where: Prisma.ManifestWhereInput) {
  const manifests = await prisma.manifest.findMany({
    where,
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    select: {
      id: true, uid: true, no: true, date: true, clientName: true,
      vehicleNo: true, trailerNo: true, vehicleLabel: true, driverName: true, vehicleSource: true, shiftCartons: true,
      invoice: {
        select: {
          id: true, uid: true, no: true, kind: true, currency: true,
          _count: { select: { manifests: true } },
          manifests: { select: { shiftCartons: true } },
          transactions: {
            where: { type: { in: [FREIGHT_TX_TYPE, INVOICE_CONTRACTOR_FREIGHT_TYPE] } },
            select: { uid: true, type: true, date: true, cashOut: true, cashIn: true, credit: true, note: true, party: { select: { name: true } }, treasury: { select: { name: true } } },
            orderBy: [{ date: 'asc' }, { id: 'asc' }],
          },
          charges: {
            where: { manifestId: null },
            select: { uid: true, qty: true, price: true, note: true, chargeType: { select: { name: true } } },
          },
        },
      },
      deal: {
        select: {
          uid: true, no: true,
          _count: { select: { manifests: true } },
          manifests: { select: { shiftCartons: true } },
          transactions: {
            where: { type: DEAL_FREIGHT_TX_TYPE },
            select: { uid: true, date: true, cashOut: true, cashIn: true, note: true, treasury: { select: { name: true } } },
            orderBy: [{ date: 'asc' }, { id: 'asc' }],
          },
          charges: {
            where: { manifestId: null },
            select: { uid: true, qty: true, price: true, note: true, chargeType: { select: { name: true } } },
          },
        },
      },
      charges: {
        select: {
          uid: true, qty: true, price: true, note: true,
          chargeType: { select: { name: true } },
          invoice: { select: { uid: true, no: true, kind: true } },
        },
      },
      dealCharges: {
        select: {
          uid: true, qty: true, price: true, note: true,
          chargeType: { select: { name: true } },
          deal: { select: { no: true } },
        },
      },
      driverTrips: { select: { uid: true, driverName: true, agreedFreight: true, departureDate: true, arrivalDate: true } },
      transactions: {
        select: {
          uid: true, date: true, type: true, note: true, shipKind: true, manifestAuto: true,
          debit: true, credit: true, cashIn: true, cashOut: true, expAmt: true,
          category: { select: { name: true, vehicleLink: true } },
          party: { select: { uid: true, name: true } },
          clearanceAgent: { select: { uid: true, name: true } },
          treasury: { select: { name: true } },
        },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      },
    },
  });

  return manifests.map((m) => {
    type Line = { id: string; name: string; qty: number; price: number; total: number; note: string | null; invoiceNo: string | null };
    const revenue: Line[] = [];
    // بند على فاتورة شراء = تكلفة مش إيراد — بيتخصم من الإيراد.
    const sign = (kind?: string) => (kind === 'PURCHASE' ? -1 : 1);
    for (const c of m.charges) {
      if (isCartonRecovery(c.chargeType.name, c.invoice?.kind) && !(m.shiftCartons > 0)) continue;
      revenue.push({
        id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
        total: sign(c.invoice?.kind) * c.qty * c.price, note: c.note, invoiceNo: c.invoice?.no ?? null,
      });
    }
    for (const c of m.dealCharges) {
      if (isCartonRecovery(c.chargeType.name) && !(m.shiftCartons > 0)) continue;
      revenue.push({
        id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
        total: c.qty * c.price, note: c.note, invoiceNo: c.deal?.no ?? null,
      });
    }
    const soleVehicle = !!m.invoice && m.invoice._count.manifests === 1;
    const unassigned: Line[] = [];
    // بند الشفتنة غير المربوط يتقسم على عربيات المستند بعدد كراتين كل عربية، والباقي من غير عربية غير مربوط.
    const shiftingLine = (c: { uid: string; qty: number; price: number; note: string | null; chargeType: { name: string } }, siblings: { shiftCartons: number }[], docNo: string | null) => {
      if (!(m.shiftCartons > 0)) return;
      const cartons = siblings.reduce((s, x) => s + (x.shiftCartons || 0), 0);
      const base = Math.max(cartons, c.qty > 1 ? c.qty : 0);
      const part = Math.min(1, m.shiftCartons / base);
      const rest = Math.max(0, 1 - cartons / base);
      const line = (ratio: number): Line => ({
        id: c.uid, name: c.chargeType.name, note: c.note, invoiceNo: docNo, total: c.qty * c.price * ratio,
        ...(c.qty > 1 ? { qty: c.qty * ratio, price: c.price } : { qty: 1, price: c.qty * c.price * ratio }),
      });
      revenue.push(line(part));
      if (rest > 1e-6) unassigned.push(line(rest));
    };
    for (const c of m.invoice?.charges ?? []) {
      if (isCartonRecovery(c.chargeType.name, m.invoice?.kind)) { shiftingLine(c, m.invoice!.manifests, m.invoice!.no); continue; }
      const line = {
        id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
        total: sign(m.invoice?.kind) * c.qty * c.price, note: c.note, invoiceNo: m.invoice?.no ?? null,
      };
      (soleVehicle ? revenue : unassigned).push(line);
    }
    // بنود عملية البيع الخارجي غير المربوطة — نفس قاعدة الفاتورة.
    const soleDealVehicle = !!m.deal && m.deal._count.manifests === 1;
    for (const c of m.deal?.charges ?? []) {
      if (isCartonRecovery(c.chargeType.name)) { shiftingLine(c, m.deal!.manifests, m.deal!.no); continue; }
      const line = {
        id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
        total: c.qty * c.price, note: c.note, invoiceNo: m.deal?.no ?? null,
      };
      (soleDealVehicle ? revenue : unassigned).push(line);
    }

    const rentLines = m.driverTrips.map((t) => ({
      id: t.uid, driverName: t.driverName, amount: t.agreedFreight || 0,
      departureDate: t.departureDate, arrivalDate: t.arrivalDate,
    }));

    const customsLines = m.transactions
      .filter((t) => t.type === 'جمارك')
      .map((t) => ({ id: t.uid, date: t.date, amount: t.credit || 0, office: t.clearanceAgent ?? t.party, note: t.note }));

    const amountOf = (t: { cashOut: number; cashIn: number; debit: number; expAmt: number }) =>
      (t.cashOut || 0) - (t.cashIn || 0) || t.expAmt || t.debit || 0;
    const expenseRows = m.transactions.filter((t) => t.type.startsWith('مصروف') && t.type !== 'مصروف على عميل');
    const isShip = (t: (typeof expenseRows)[number]) => t.type === SHIPPING_EXPENSE_TX_TYPE;
    const toLine = (t: (typeof expenseRows)[number]) => ({
      id: t.uid, date: t.date,
      category: isShip(t) ? SHIP_KIND_LABEL[shipKindOf(t)] : t.category?.name ?? null,
      kind: shipKindOf(t),
      amount: amountOf(t),
      // من كشف العربية: يتعدّل من الكشف فقط.
      auto: !!t.manifestAuto,
      // تحميل أو شفتنة على حساب بدون خزنة — مكان الخزنة اسم الحساب.
      note: t.note, treasury: t.treasury?.name ?? (isShip(t) && t.party ? `على حساب ${t.party.name}` : null),
    });
    // مصروف الشحن من صرف النقدية، أو مصروف قديم على بند مربوط بعربية (تحميل/شفتنة).
    const vehicleExpenses = expenseRows.filter((t) => isShip(t) || t.category?.vehicleLink).map(toLine);
    const otherExpenses = expenseRows.filter((t) => !isShip(t) && !t.category?.vehicleLink).map(toLine);

    // ناولون فاتورة البيع — نصيب العربية منه. فاتورة الشراء ناولونها على تكلفة البضاعة.
    const share = m.invoice ? 1 / Math.max(1, m.invoice._count.manifests) : 0;
    const freightLines = m.invoice?.kind === 'SALE'
      ? m.invoice.transactions.map((t) => ({
          // على مقاول: المبلغ له على حسابه (credit)، ومكان الخزنة اسم المقاول.
          id: t.uid, date: t.date,
          amount: (t.type === INVOICE_CONTRACTOR_FREIGHT_TYPE ? t.credit || 0 : (t.cashOut || 0) - (t.cashIn || 0)) * share,
          note: t.note, treasury: t.type === INVOICE_CONTRACTOR_FREIGHT_TYPE ? t.party?.name ?? null : t.treasury?.name ?? null, invoiceNo: m.invoice!.no,
        }))
      : [];
    // ناولون عملية البيع الخارجي — نفس معاملة فاتورة البيع.
    const dealShare = m.deal ? 1 / Math.max(1, m.deal._count.manifests) : 0;
    for (const t of m.deal?.transactions ?? []) {
      freightLines.push({
        id: t.uid, date: t.date, amount: ((t.cashOut || 0) - (t.cashIn || 0)) * dealShare,
        note: t.note, treasury: t.treasury?.name ?? null, invoiceNo: m.deal!.no,
      });
    }

    const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);
    // التحميل والشفتنة وأي بند مربوط بعربية — مجمّعين بالاسم.
    const byCategory = new Map<string, number>();
    for (const e of vehicleExpenses) {
      const k = e.category ?? 'أخرى';
      byCategory.set(k, (byCategory.get(k) ?? 0) + e.amount);
    }

    const revenueTotal = revenue.reduce((s, l) => s + l.total, 0);
    const rent = sum(rentLines);
    const customs = sum(customsLines);
    const vehicleCosts = sum(vehicleExpenses);
    const freight = sum(freightLines);
    const costs = rent + customs + vehicleCosts + freight;

    return {
      id: m.uid,
      no: m.no,
      date: m.date,
      clientName: m.clientName,
      vehicleNo: m.vehicleNo,
      trailerNo: m.trailerNo,
      vehicleLabel: m.vehicleLabel,
      driverName: m.driverName,
      vehicleSource: m.vehicleSource,
      invoice: m.invoice ? { id: m.invoice.uid, no: m.invoice.no, kind: m.invoice.kind, currency: m.invoice.currency } : null,
      deal: m.deal ? { id: m.deal.uid, no: m.deal.no } : null,
      revenue,
      revenueTotal,
      unassignedCharges: unassigned,
      rent: { total: rent, lines: rentLines },
      customs: { total: customs, lines: customsLines },
      freight: { total: freight, lines: freightLines, shared: (!!m.invoice && share < 1) || (!!m.deal && dealShare < 1) },
      vehicleExpenses: {
        total: vehicleCosts,
        lines: vehicleExpenses,
        byCategory: [...byCategory.entries()].map(([name, total]) => ({ name, total })),
      },
      otherExpenses: { total: sum(otherExpenses), lines: otherExpenses },
      costs,
      profit: revenueTotal - costs,
    };
  });
}
