"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.lookupNames = lookupNames;
exports.creatorOf = creatorOf;
async function lookupNames(db, events) {
    const rows = events.flatMap((e) => [e.before, e.after]).filter((r) => !!r);
    const ids = (f) => [...new Set(rows.flatMap(f).filter((x) => !!x))];
    const select = { id: true, name: true };
    const [party, category, treasury, user] = await Promise.all([
        db.party.findMany({ where: { id: { in: ids((r) => [r.partyId]) } }, select }),
        db.expenseCategory.findMany({ where: { id: { in: ids((r) => [r.categoryId]) } }, select }),
        db.treasuryAccount.findMany({ where: { id: { in: ids((r) => [r.treasuryId, r.treasuryId2]) } }, select }),
        db.user.findMany({ where: { id: { in: ids((r) => [r.createdById]) } }, select }),
    ]);
    const lookup = (list) => {
        const m = new Map(list.map((x) => [x.id, x.name]));
        return (id) => m.get(id);
    };
    return { party: lookup(party), category: lookup(category), treasury: lookup(treasury), user: lookup(user) };
}
function creatorOf(changes, names) {
    const ids = changes.map((c) => (c.before ? null : c.after.createdById));
    const [first] = ids;
    return first && ids.every((i) => i === first) ? names.user(first) : undefined;
}
//# sourceMappingURL=lookup-names.js.map