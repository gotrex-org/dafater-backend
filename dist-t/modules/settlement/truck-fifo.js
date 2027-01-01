"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runFifo = runFifo;
function runFifo(ins, outs) {
    const events = [
        ...ins.filter((e) => e.qty > 0).map((e) => ({ at: e.at.getTime(), seq: e.seq, dir: 0, qty: e.qty, lot: e.lot })),
        ...outs.filter((e) => e.qty > 0).map((e) => ({ at: e.at.getTime(), seq: e.seq, dir: 1, qty: e.qty, saleItemId: e.saleItemId })),
    ];
    events.sort((a, b) => a.at - b.at || a.dir - b.dir || a.seq - b.seq);
    const EPS = 1e-9;
    const lots = [];
    const waiting = [];
    const takes = [];
    const take = (saleItemId, lot, qty) => {
        if (saleItemId == null || qty <= EPS)
            return;
        takes.push({ saleItemId, lot, qty });
    };
    for (const e of events) {
        if (e.dir === 0) {
            let left = e.qty;
            while (left > EPS && waiting.length) {
                const w = waiting[0];
                const q = Math.min(left, w.left);
                take(w.saleItemId, e.lot ?? null, q);
                w.left -= q;
                left -= q;
                if (w.left <= EPS)
                    waiting.shift();
            }
            if (left > EPS)
                lots.push({ lot: e.lot ?? null, left });
            continue;
        }
        let need = e.qty;
        while (need > EPS && lots.length) {
            const l = lots[0];
            const q = Math.min(need, l.left);
            take(e.saleItemId ?? null, l.lot, q);
            l.left -= q;
            need -= q;
            if (l.left <= EPS)
                lots.shift();
        }
        if (need > EPS)
            waiting.push({ saleItemId: e.saleItemId ?? null, left: need });
    }
    const remaining = new Map();
    for (const l of lots)
        if (l.lot != null)
            remaining.set(l.lot, (remaining.get(l.lot) ?? 0) + l.left);
    const pending = new Map();
    for (const w of waiting)
        if (w.saleItemId != null)
            pending.set(w.saleItemId, (pending.get(w.saleItemId) ?? 0) + w.left);
    return { takes, remaining, pending };
}
//# sourceMappingURL=truck-fifo.js.map