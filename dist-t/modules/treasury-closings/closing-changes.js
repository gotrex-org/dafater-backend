"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.round2 = void 0;
exports.changesSince = changesSince;
exports.totals = totals;
const local_day_1 = require("../../common/local-day");
const treasury_changes_1 = require("../push/treasury-changes");
const round2 = (n) => Math.round(n * 100) / 100 || 0;
exports.round2 = round2;
const on = (r, treasuryId) => (r ? (0, treasury_changes_1.cashOn)(r, treasuryId) : 0);
function kindOf(c, closedAt) {
    if (c.before)
        return c.before.createdAt && new Date(c.before.createdAt) <= closedAt ? 'old' : 'new';
    return c.after.date < (0, local_day_1.localDayOf)(closedAt) ? 'backdated' : 'new';
}
function changesSince(events, treasuryId, closedAt) {
    const groups = new Map();
    for (const e of events) {
        const key = e.groupId ? `g${e.groupId}` : `t${e.txid}`;
        groups.set(key, [...(groups.get(key) ?? []), e]);
    }
    return [...groups.values()].flatMap((list) => {
        const group = (0, treasury_changes_1.netChanges)(list, treasuryId);
        return group.map((change) => ({
            change, group, kind: kindOf(change, closedAt), at: list[list.length - 1].at, actor: list[0].actor,
            delta: (0, exports.round2)(on(change.after, treasuryId) - on(change.before, treasuryId)),
        }));
    });
}
function totals(changes, treasuryId) {
    let cashIn = 0, cashOut = 0, oldEffect = 0;
    for (const { change: { before, after }, kind, delta } of changes) {
        if (kind === 'old') {
            oldEffect += delta;
            continue;
        }
        cashIn += Math.max(on(after, treasuryId), 0) - Math.max(on(before, treasuryId), 0);
        cashOut += Math.max(-on(after, treasuryId), 0) - Math.max(-on(before, treasuryId), 0);
    }
    return { cashIn: (0, exports.round2)(cashIn), cashOut: (0, exports.round2)(cashOut), oldEffect: (0, exports.round2)(oldEffect) };
}
//# sourceMappingURL=closing-changes.js.map