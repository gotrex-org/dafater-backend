"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readyGroups = readyGroups;
const SETTLE_MS = 2_000;
const MAX_WAIT_MS = 60_000;
function readyGroups(events, during, now) {
    const groups = new Map();
    const waiting = new Set();
    for (const e of events) {
        const at = e.at.getTime();
        const reqs = during(at);
        const key = reqs.length === 1 ? `r${reqs[0].id}` : `t${e.txid}`;
        const busy = now - at < SETTLE_MS || reqs.some((r) => r.end === null);
        if (busy && now - at < MAX_WAIT_MS)
            waiting.add(key);
        const req = reqs.length === 1 ? reqs[0] : undefined;
        const g = groups.get(key) ?? { events: [], actor: req?.userName, actorId: req?.userId };
        g.events.push(e);
        groups.set(key, g);
    }
    return [...groups].filter(([k]) => !waiting.has(k)).map(([, g]) => g);
}
//# sourceMappingURL=event-groups.js.map