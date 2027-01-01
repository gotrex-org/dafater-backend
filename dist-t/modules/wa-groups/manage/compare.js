"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.compare = compare;
const text_1 = require("../text");
const DAY = 86_400_000;
const WINDOW = 2;
const plate = (s) => (0, text_1.norm)(s).replace(/[^\p{L}\p{N}]/gu, '');
function compare(told, recorded) {
    const pairs = [];
    for (const t of told) {
        recorded.forEach((r, i) => {
            if (t.direction !== r.direction)
                return;
            const sameItem = t.productId && r.productId ? t.productId === r.productId : (0, text_1.norm)(t.item) === (0, text_1.norm)(r.item);
            if (!sameItem)
                return;
            const mine = t.recordUid === r.uid;
            if (t.recordUid && !mine)
                return;
            const apart = Math.abs(Date.parse(t.day) - Date.parse(r.day)) / DAY;
            if (!mine && apart > WINDOW)
                return;
            const tp = plate(t.vehicleNo);
            const rp = plate(r.vehicleNo);
            const sameCar = !!tp && !!rp && (tp.includes(rp) || rp.includes(tp));
            if (!mine && tp && rp && !sameCar && t.qty !== r.qty)
                return;
            pairs.push({ t, i, score: (mine ? 1000 : 0) + (sameCar ? 100 : 0) + (t.qty === r.qty ? 50 : 0) - apart });
        });
    }
    pairs.sort((a, b) => b.score - a.score || a.t.id - b.t.id || a.i - b.i);
    const used = new Set();
    const out = new Map();
    for (const { t, i } of pairs) {
        if (used.has(i) || out.has(t.id))
            continue;
        used.add(i);
        const { uid, type, no, day, qty } = recorded[i];
        out.set(t.id, { state: Math.abs(qty - t.qty) < 0.001 ? 'MATCH' : 'DIFF', record: { uid, type, no, day, qty } });
    }
    for (const t of told)
        if (!out.has(t.id))
            out.set(t.id, { state: 'MISSING', record: null });
    return out;
}
//# sourceMappingURL=compare.js.map