"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QTY_EPS = void 0;
exports.splitQty = splitQty;
exports.QTY_EPS = 1e-6;
function splitQty(docQty, rows) {
    const qty = new Map();
    let left = docQty;
    const rank = (r) => (r.posted != null ? 0 : r.qty != null ? 1 : 2);
    for (const r of [...rows].sort((a, b) => rank(a) - rank(b) || a.id - b.id)) {
        const q = r.posted ?? (r.qty != null && r.qty <= left + exports.QTY_EPS ? r.qty : left);
        qty.set(r.id, q);
        left = Math.max(0, left - q);
    }
    return { qty, left: left <= exports.QTY_EPS ? 0 : left };
}
//# sourceMappingURL=item-split.js.map