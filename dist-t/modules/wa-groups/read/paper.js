"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanNo = void 0;
exports.paperDay = paperDay;
exports.totalProblem = totalProblem;
exports.sameDoc = sameDoc;
const text_1 = require("../text");
const DAY = 86_400_000;
const cleanNo = (s) => (0, text_1.latinDigits)(s ?? '').replace(/[\u200e\u200f]/g, '').trim().slice(0, 40) || null;
exports.cleanNo = cleanNo;
function paperDay(s, sentDay) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s))
        return null;
    const at = Date.parse(s);
    if (Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== s)
        return null;
    const late = (Date.parse(sentDay) - at) / DAY;
    return late >= -1 && late <= 60 ? s : null;
}
const money = (n) => (0, text_1.round3)(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
function totalProblem(rows, total) {
    if (!total || !rows.length)
        return null;
    if (rows.some((r) => r.price === null))
        return 'سعر بعض الأصناف غير واضح. راجعها مع الورقة';
    const sum = rows.reduce((s, r) => s + r.qty * r.price, 0);
    return Math.abs(sum - total) <= 1 ? null : `مجموع الأصناف ${money(sum)}، والمكتوب في الورقة ${money(total)}. راجع الكميات والأسعار`;
}
function sameDoc(m, recorded) {
    const no = (0, text_1.norm)(m.docNo);
    if (!no)
        return null;
    const party = (x) => (0, text_1.norm)(x.movements.find((r) => r.partyName)?.partyName);
    const mine = party(m);
    return recorded.find((x) => x.id !== m.id && (0, text_1.norm)(x.docNo) === no && (!mine || !party(x) || party(x) === mine))?.sentAt ?? null;
}
//# sourceMappingURL=paper.js.map