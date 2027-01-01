"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncPairedPartyLeg = syncPairedPartyLeg;
const PAIRED_PARTY_TYPES = ['تحويل بين أطراف', 'تسوية عهدة لعميل'];
async function syncPairedPartyLeg(prisma, uid) {
    const t = await prisma.transaction.findUnique({
        where: { uid },
        select: { id: true, groupId: true, type: true, date: true, debit: true, credit: true },
    });
    if (!t?.groupId || !PAIRED_PARTY_TYPES.includes(t.type))
        return;
    const amount = Number(t.debit) || Number(t.credit) || 0;
    if (amount <= 0)
        return;
    const legs = await prisma.transaction.findMany({
        where: { groupId: t.groupId, type: t.type, id: { not: t.id } },
        select: { id: true, debit: true },
    });
    if (!legs.length)
        return;
    await prisma.$transaction(legs.map((l) => prisma.transaction.update({
        where: { id: l.id },
        data: { date: t.date, ...(Number(l.debit) > 0 ? { debit: amount } : { credit: amount }) },
    })));
}
//# sourceMappingURL=transfer-sync.js.map