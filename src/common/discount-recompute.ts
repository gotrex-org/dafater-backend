import { PrismaService } from '../prisma/prisma.service';

const stepOf = (r: string) => (r === 'MONTHLY' ? 1 : r === 'QUARTERLY' ? 3 : 12);

/** مبلغ بضاعة الطرف في [from, to): للعميل فواتير البيع، وللمورد فواتير الشراء. */
export async function goodsVolume(prisma: PrismaService, partyId: number, from: Date, to: Date, role?: string) {
  const kind = role === 'CLIENT' ? 'SALE' : 'PURCHASE';
  const items = await prisma.invoiceItem.findMany({
    where: { invoice: { partyId, kind, fake: false, pending: false, date: { gte: from, lt: to } } },
    select: { qty: true, price: true },
  });
  return items.reduce((s, it) => s + it.qty * it.price, 0);
}

/**
 * الخصم بالنسبة من مشتريات فترة يتحسب من جديد بعد إضافة فاتورة أو تعديلها أو حذفها للطرف،
 * فلا يبقى على حجم المشتريات القديم. الخصم الدوري يأخذ فترته ونسبته من جدوله، واليدوي من
 * الحقول المحفوظة عليه. الخصم بمبلغ أو بالكراتين لا يتغيّر.
 */
export async function recomputePercentDiscounts(prisma: PrismaService, partyIds: number[]) {
  const ids = [...new Set(partyIds.filter((x) => x != null))];
  if (!ids.length) return;
  const discounts = await prisma.discount.findMany({
    where: { partyId: { in: ids }, OR: [{ percent: { gt: 0 } }, { schedule: { percent: { gt: 0 }, cartons: { lte: 0 } } }] },
    select: {
      id: true, date: true, amount: true, percent: true, periodFrom: true, periodTo: true,
      party: { select: { id: true, role: true } },
      schedule: { select: { percent: true, recurrence: true } },
    },
  });
  for (const d of discounts) {
    let pct: number, from: Date, to: Date;
    if (d.percent && d.periodFrom && d.periodTo) {
      pct = d.percent; from = d.periodFrom; to = d.periodTo;
    } else if (d.schedule && d.schedule.percent > 0) {
      pct = d.schedule.percent; to = d.date;
      from = new Date(d.date); from.setMonth(from.getMonth() - stepOf(d.schedule.recurrence));
    } else continue;
    const amount = ((await goodsVolume(prisma, d.party.id, from, to, d.party.role)) * pct) / 100;
    if (Math.abs(amount - d.amount) < 0.005) continue;
    const isSupplier = d.party.role === 'SUPPLIER';
    await prisma.$transaction([
      prisma.discount.update({ where: { id: d.id }, data: { amount } }),
      prisma.transaction.updateMany({ where: { discountId: d.id }, data: isSupplier ? { debit: amount } : { credit: amount } }),
    ]);
  }
}
