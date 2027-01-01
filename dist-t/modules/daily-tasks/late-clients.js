"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LATE_AFTER_DAYS = void 0;
exports.lateClients = lateClients;
exports.LATE_AFTER_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
function lateClients(accounts, now = new Date()) {
    const limit = now.getTime() - exports.LATE_AFTER_DAYS * DAY_MS;
    return accounts
        .filter((a) => a.balance > 0.009)
        .map((a) => ({ ...a, since: a.lastCollection ?? a.firstMovement }))
        .filter((a) => !a.since || a.since.getTime() < limit)
        .sort((a, b) => (a.since?.getTime() ?? 0) - (b.since?.getTime() ?? 0) || b.balance - a.balance)
        .map((a) => ({
        id: a.uid, name: a.name, currency: a.currency, balance: a.balance, lastCollection: a.lastCollection,
        days: a.since ? Math.floor((now.getTime() - a.since.getTime()) / DAY_MS) : null,
    }));
}
//# sourceMappingURL=late-clients.js.map