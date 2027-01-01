"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cairoToUtc = cairoToUtc;
exports.parseStamp = parseStamp;
exports.toMessages = toMessages;
const text_1 = require("../text");
const DAY = 86_400_000;
const CAIRO = 'Africa/Cairo';
function cairoToUtc(y, mo, d, h, mi) {
    const want = Date.UTC(y, mo - 1, d, h, mi);
    const shown = (t) => Date.parse(`${new Date(t).toLocaleString('sv-SE', { timeZone: CAIRO }).replace(' ', 'T')}Z`);
    let t = want - (shown(want) - want);
    t = want - (shown(t) - t);
    return new Date(t);
}
function clock(s) {
    const m = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp]\.?[Mm]|[صم])?/.exec(s);
    if (!m)
        return null;
    let h = Number(m[1]);
    if (m[3])
        h = (h % 12) + (/^[pم]/i.test(m[3]) ? 12 : 0);
    return h < 24 && Number(m[2]) < 60 ? [h, Number(m[2])] : null;
}
function parseStamp(pre, now = new Date()) {
    const m = /^\s*\[([^\]]+)\]\s*([\s\S]*?):?\s*$/.exec(pre);
    if (!m)
        return null;
    const head = (0, text_1.latinDigits)(m[1]).replace(/[\u200e\u200f\u061c]/g, '');
    const time = clock(head);
    const date = /(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})/.exec(head);
    if (!time || !date)
        return null;
    const [a, b, c] = date.slice(1).map(Number);
    const options = date[1].length === 4 ? [[a, b, c]] : [[c, b, a], [c, a, b]].map(([y, mo, d]) => [y < 100 ? y + 2000 : y, mo, d]);
    for (const [y, mo, d] of options) {
        if (mo < 1 || mo > 12 || d < 1 || d > 31)
            continue;
        const at = cairoToUtc(y, mo, d, ...time);
        if (at.getTime() <= now.getTime() + DAY / 24)
            return { at, sender: m[2].trim() };
    }
    return null;
}
function toMessages(rows, now = new Date()) {
    const stamps = rows.map((r) => (r.pre ? parseStamp(r.pre, now) : null));
    const out = [];
    let sender = null;
    let prev = 0;
    rows.forEach((r, i) => {
        const s = stamps[i];
        let at = s?.at.getTime();
        if (at === undefined) {
            const near = stamps.slice(0, i).reverse().find(Boolean) ?? stamps.slice(i).find(Boolean);
            const t = r.time ? clock((0, text_1.latinDigits)(r.time)) : null;
            if (!t)
                at = prev || (near?.at ?? now).getTime();
            else {
                const [y, mo, d] = (near?.at ?? now).toLocaleDateString('en-CA', { timeZone: CAIRO }).split('-').map(Number);
                at = cairoToUtc(y, mo, d, ...t).getTime();
                if (prev && at < prev - 60_000 && at + DAY <= now.getTime())
                    at += DAY;
            }
        }
        if (at <= prev)
            at = Math.floor(at / 60_000) === Math.floor(prev / 60_000) || at < prev ? prev + 1 : at;
        prev = at;
        sender = r.fromMe ? null : s?.sender || r.sender || sender;
        out.push({ waId: r.id, sender, fromMe: r.fromMe, type: r.type, text: r.text, sentAt: new Date(at), revoked: r.revoked, fileName: r.fileName });
    });
    return out;
}
//# sourceMappingURL=chat-message.js.map