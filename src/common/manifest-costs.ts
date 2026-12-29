import { Prisma, PrismaClient } from '@prisma/client';
import { loadingAccount } from './loading-account';
import { cartonsAccount, DEFAULT_CARTON_PRICE, DEFAULT_SHIFT_LABOR, isCartonName } from './cartons-account';
import { SHIPPING_EXPENSE_TX_TYPE } from './vehicle-profit';

/**
 * تحميل وشفتنة العربية من كشفها. الحقول على الكشف هي الأصل، والحركات ظل لها (`Transaction.manifestAuto`)
 * بتتبني من جديد مع كل حفظ للكشف أو لفاتورته:
 *   LOADING        تحميل العربية ← له على حساب «العمالة»
 *   SHIFT_CARTONS  الكراتين × سعر الكرتونة ← تتخصم من «رصيد الكراتين»
 *   SHIFT_LABOR    الكراتين × عمالة الكرتونة ← له على حساب «العمالة»
 * الثلاثة «مصروف شحن» بدون خزنة، فبتدخل تكاليف العربية وربحها.
 *
 * shiftMode: null كشف قديم لم يُختر له · AUTO يتبع بند الشفتنة في الفاتورة · MANUAL عدد مكتوب · NONE بدون شفتنة.
 */
type Db = PrismaClient | Prisma.TransactionClient;
type Doc = { invoiceId?: number | null; dealId?: number | null };

const round = (n: number) => Math.round(n * 1000) / 1000;

/** بند الشفتنة على مستند العربية. qty = 0 مع total > 0 يعني البند مكتوب كمبلغ واحد بدون عدد. */
export async function docShifting(db: Db, doc: Doc): Promise<{ qty: number; total: number }> {
  const select = { qty: true, price: true, chargeType: { select: { name: true } } } as const;
  const charges = doc.invoiceId != null
    ? await db.invoiceCharge.findMany({ where: { invoiceId: doc.invoiceId, invoice: { kind: 'SALE', fake: false, pending: false } }, select })
    : doc.dealId != null
      ? await db.dealCharge.findMany({ where: { dealId: doc.dealId }, select })
      : [];
  const mine = charges.filter((c) => isCartonName(c.chargeType.name) && c.qty * c.price > 0);
  const total = mine.reduce((s, c) => s + c.qty * c.price, 0);
  const qty = mine.reduce((s, c) => s + c.qty, 0);
  return { qty: qty > 1 ? qty : 0, total };
}

/** آخر سعر كرتونة وعمالة اتكتبوا في كشف، وإلا الافتراضي. */
export async function lastShiftRates(db: Db): Promise<{ price: number; labor: number }> {
  const last = await db.manifest.findFirst({
    where: { shiftCartons: { gt: 0 }, shiftPrice: { not: null } },
    orderBy: { updatedAt: 'desc' }, select: { shiftPrice: true, shiftLabor: true },
  });
  return { price: last?.shiftPrice ?? DEFAULT_CARTON_PRICE, labor: last?.shiftLabor ?? DEFAULT_SHIFT_LABOR };
}

/**
 * عدد الكراتين التلقائي لعربية: عدد البند ناقص اللي على عربيات المستند التانية. لو المستند على أكثر من
 * عربية، أو البند مبلغ واحد بدون عدد، ما يزيدش عن حمولة العربية نفسها.
 */
export function autoCartons(charge: { qty: number; total: number }, others: { count: number; cartons: number }, load: number) {
  if (!(charge.total > 0)) return 0;
  if (!charge.qty) return round(load);
  const left = Math.max(0, charge.qty - others.cartons);
  return round(others.count > 0 ? Math.min(left, load) : left);
}

export async function shiftPreview(db: Db, doc: Doc, load: number, excludeId?: number) {
  const charge = await docShifting(db, doc);
  const others = doc.invoiceId != null || doc.dealId != null
    ? await db.manifest.findMany({
        where: { ...(doc.invoiceId != null ? { invoiceId: doc.invoiceId } : { dealId: doc.dealId }), ...(excludeId ? { NOT: { id: excludeId } } : {}) },
        select: { shiftCartons: true },
      })
    : [];
  const used = others.reduce((s, m) => s + m.shiftCartons, 0);
  return { ...charge, usedElsewhere: used, cartons: autoCartons(charge, { count: others.length, cartons: used }, load), ...(await lastShiftRates(db)) };
}

const loadOf = (items: { qty: number }[]) => items.reduce((s, it) => s + (it.qty || 0), 0);

/** يبني حركات التحميل والشفتنة للكشف من حقوله. */
async function rebuildRows(db: Db, manifestId: number, createdById?: number) {
  const m = await db.manifest.findUnique({
    where: { id: manifestId },
    select: { id: true, date: true, loadingAmount: true, shiftCartons: true, shiftPrice: true, shiftLabor: true },
  });
  if (!m) return;
  const cartons = m.shiftCartons || 0;
  const amounts = {
    LOADING: m.loadingAmount || 0,
    SHIFT_CARTONS: cartons * (m.shiftPrice || 0),
    SHIFT_LABOR: cartons * (m.shiftLabor || 0),
  };
  for (const key of Object.keys(amounts) as (keyof typeof amounts)[]) {
    const amount = round(amounts[key]);
    const where = { manifestId_manifestAuto: { manifestId: m.id, manifestAuto: key } };
    if (!(amount > 0)) {
      await db.transaction.deleteMany({ where: { manifestId: m.id, manifestAuto: key } });
      continue;
    }
    const acc = key === 'SHIFT_CARTONS' ? await cartonsAccount(db) : await loadingAccount(db);
    const data = {
      date: m.date, partyId: acc.id, credit: amount, expAmt: amount,
      note: key === 'LOADING' ? null
        : key === 'SHIFT_CARTONS' ? `شفتنة ${cartons} كرتونة × ${m.shiftPrice}`
        : `عمالة شفتنة ${cartons} كرتونة × ${m.shiftLabor}`,
    };
    const exists = await db.transaction.findUnique({ where, select: { id: true } });
    if (exists) await db.transaction.update({ where, data });
    else {
      await db.transaction.create({
        data: {
          ...data, type: SHIPPING_EXPENSE_TX_TYPE, shipKind: key === 'LOADING' ? 'LOADING' : 'SHIFTING',
          manifestId: m.id, manifestAuto: key, ...(createdById ? { createdById } : {}),
        },
      });
    }
  }
}

/** بعد حفظ كشف: عدد الشفتنة التلقائي (له ولباقي عربيات مستنده) ثم الحركات. */
export async function syncManifestCosts(prisma: PrismaClient, manifestId: number, createdById?: number) {
  const m = await prisma.manifest.findUnique({ where: { id: manifestId }, select: { invoiceId: true, dealId: true } });
  if (!m) return;
  if (m.invoiceId != null || m.dealId != null) return syncDocCosts(prisma, m, createdById);
  await syncSet(prisma, [manifestId], m, createdById);
}

/** بعد حفظ فاتورة أو بيع خارجي: كل كشوف عربياته. */
export async function syncDocCosts(prisma: PrismaClient, doc: Doc, createdById?: number) {
  const list = await prisma.manifest.findMany({
    where: doc.invoiceId != null ? { invoiceId: doc.invoiceId } : { dealId: doc.dealId },
    orderBy: { id: 'asc' }, select: { id: true },
  });
  if (list.length) await syncSet(prisma, list.map((x) => x.id), doc, createdById);
}

async function syncSet(prisma: PrismaClient, ids: number[], doc: Doc, createdById?: number) {
  await prisma.$transaction(async (db) => {
    const charge = await docShifting(db, doc);
    const rows = await db.manifest.findMany({
      where: { id: { in: ids } }, orderBy: { id: 'asc' },
      select: { id: true, shiftMode: true, shiftCartons: true, shiftPrice: true, shiftLabor: true, items: { select: { qty: true } } },
    });
    // المكتوب يدوياً ثابت، والتلقائي يوزّع الباقي على العربيات بالترتيب.
    let used = rows.filter((r) => r.shiftMode === 'MANUAL').reduce((s, r) => s + r.shiftCartons, 0);
    let rates: { price: number; labor: number } | null = null;
    for (const r of rows) {
      let cartons = r.shiftMode === 'MANUAL' ? r.shiftCartons : 0;
      if (r.shiftMode === 'AUTO') {
        cartons = autoCartons(charge, { count: rows.length - 1, cartons: used }, loadOf(r.items));
        used += cartons;
      }
      const data: Prisma.ManifestUpdateInput = {};
      if (cartons !== r.shiftCartons) data.shiftCartons = cartons;
      if (cartons > 0 && (r.shiftPrice == null || r.shiftLabor == null)) {
        rates ??= await lastShiftRates(db);
        if (r.shiftPrice == null) data.shiftPrice = rates.price;
        if (r.shiftLabor == null) data.shiftLabor = rates.labor;
      }
      if (Object.keys(data).length) await db.manifest.update({ where: { id: r.id }, data });
      await rebuildRows(db, r.id, createdById);
    }
  });
}
