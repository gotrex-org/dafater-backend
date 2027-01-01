"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.goodsVolume = goodsVolume;
exports.recomputePercentDiscounts = recomputePercentDiscounts;
const stepOf = (r) => (r === 'MONTHLY' ? 1 : r === 'QUARTERLY' ? 3 : 12);
async function goodsVolume(prisma, partyId, from, to, role) {
    const kind = role === 'CLIENT' ? 'SALE' : 'PURCHASE';
    const items = await prisma.invoiceItem.findMany({
        where: { invoice: { partyId, kind, fake: false, pending: false, date: { gte: from, lt: to } } },
        select: { qty: true, price: true },
    });
    return items.reduce((s, it) => s + it.qty * it.price, 0);
}
async function recomputePercentDiscounts(prisma, partyIds) {
    const ids = [...new Set(partyIds.filter((x) => x != null))];
    if (!ids.length)
        return;
    const discounts = await prisma.discount.findMany({
        where: { partyId: { in: ids }, OR: [{ percent: { gt: 0 } }, { schedule: { percent: { gt: 0 }, cartons: { lte: 0 } } }] },
        select: {
            id: true, date: true, amount: true, percent: true, periodFrom: true, periodTo: true,
            party: { select: { id: true, role: true } },
            schedule: { select: { percent: true, recurrence: true } },
        },
    });
    for (const d of discounts) {
        let pct, from, to;
        if (d.percent && d.periodFrom && d.periodTo) {
            pct = d.percent;
            from = d.periodFrom;
            to = d.periodTo;
        }
        else if (d.schedule && d.schedule.percent > 0) {
            pct = d.schedule.percent;
            to = d.date;
            from = new Date(d.date);
            from.setMonth(from.getMonth() - stepOf(d.schedule.recurrence));
        }
        else
            continue;
        const amount = ((await goodsVolume(prisma, d.party.id, from, to, d.party.role)) * pct) / 100;
        if (Math.abs(amount - d.amount) < 0.005)
            continue;
        const isSupplier = d.party.role === 'SUPPLIER';
        await prisma.$transaction([
            prisma.discount.update({ where: { id: d.id }, data: { amount } }),
            prisma.transaction.updateMany({ where: { discountId: d.id }, data: isSupplier ? { debit: amount } : { credit: amount } }),
        ]);
    }
}
//# sourceMappingURL=discount-recompute.js.map