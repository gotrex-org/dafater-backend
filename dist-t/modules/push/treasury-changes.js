"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TYPE_LABEL = void 0;
exports.cashOn = cashOn;
exports.pairChanges = pairChanges;
exports.netChanges = netChanges;
exports.money = money;
exports.describeChange = describeChange;
exports.composeMessage = composeMessage;
function cashOn(r, treasuryId) {
    let n = 0;
    if (r.treasuryId === treasuryId)
        n += r.cashIn - r.cashOut;
    if (r.treasuryId2 === treasuryId)
        n += r.cashIn2 - r.cashOut2;
    return Math.round(n * 100) / 100;
}
const other = (r, treasuryId) => (r.treasuryId === treasuryId ? r.treasuryId2 : r.treasuryId) ?? null;
function pairChanges(events, on, same, rules) {
    const removed = [];
    const added = [];
    const take = (list, match) => {
        const i = list.findIndex(match);
        return i < 0 ? undefined : list.splice(i, 1)[0];
    };
    for (const e of events) {
        if (e.before && on(e.before)) {
            const b = e.before;
            if (!take(added, (r) => same(r, b)))
                removed.push(b);
        }
        if (e.after && on(e.after)) {
            const a = e.after;
            if (!take(removed, (r) => same(r, a)))
                added.push(a);
        }
    }
    const out = [];
    for (const rule of rules) {
        for (const b of [...removed]) {
            const a = take(added, (r) => rule(r, b));
            if (a) {
                removed.splice(removed.indexOf(b), 1);
                out.push({ before: b, after: a });
            }
        }
    }
    return [...out, ...added.map((after) => ({ after })), ...removed.map((before) => ({ before }))];
}
function netChanges(events, treasuryId) {
    return pairChanges(events, (r) => cashOn(r, treasuryId) !== 0, (a, b) => cashOn(a, treasuryId) === cashOn(b, treasuryId) && a.type === b.type && a.date === b.date &&
        a.partyId === b.partyId && a.categoryId === b.categoryId && other(a, treasuryId) === other(b, treasuryId), [
        (a, b) => a.type === b.type && a.partyId === b.partyId,
        (a, b) => a.type === b.type,
        (a, b) => a.partyId !== null && a.partyId === b.partyId,
    ]);
}
exports.TYPE_LABEL = {
    commission: 'عمولة', driverFreight: 'ناولون سائق', driverTea: 'شاي سائق', driverWeightDiff: 'فرق وزن',
    truckWeightDiff: 'فرق وزن', truckDelay: 'عطلة عربية', loanReturn: 'رد سلفة', loanDebt: 'سلفة',
};
function money(n, currency) {
    return `${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency === 'USD' ? '$' : 'ج'}`;
}
const flow = (n, currency) => `${n > 0 ? 'دخل' : 'خرج'} ${money(n, currency)}`;
function label(r, treasuryId, names) {
    const parts = [exports.TYPE_LABEL[r.type] ?? r.type];
    const party = r.partyId ? names.party(r.partyId) : undefined;
    const category = r.categoryId ? names.category(r.categoryId) : undefined;
    const otherId = other(r, treasuryId);
    const otherName = otherId && otherId !== treasuryId ? names.treasury(otherId) : undefined;
    if (party)
        parts.push(party);
    if (category)
        parts.push(category);
    if (otherName)
        parts.push(`${cashOn(r, treasuryId) > 0 ? 'من' : 'إلى'} ${otherName}`);
    return parts.join(' · ');
}
function describeChange(c, treasuryId, currency, names) {
    if (c.before && c.after) {
        const from = cashOn(c.before, treasuryId);
        const to = cashOn(c.after, treasuryId);
        const what = label(c.after, treasuryId, names);
        if (from !== to)
            return `تعديل: ${what}\nمن ${flow(from, currency)} إلى ${flow(to, currency)}`;
        const old = label(c.before, treasuryId, names);
        const changes = [
            old !== what ? `كانت: ${old}` : '',
            c.before.date !== c.after.date ? `التاريخ من ${c.before.date} إلى ${c.after.date}` : '',
        ].filter(Boolean);
        return [`تعديل: ${flow(to, currency)} · ${what}`, ...changes].join('\n');
    }
    const r = (c.after ?? c.before);
    return `${c.after ? '' : 'حذف: '}${flow(cashOn(r, treasuryId), currency)} · ${label(r, treasuryId, names)}`;
}
function composeMessage(changes, treasury, names, actor) {
    if (!changes.length)
        return null;
    const title = /^(ال)?خز/.test(treasury.name.trim()) ? treasury.name.trim() : `خزنة ${treasury.name.trim()}`;
    const lines = [];
    if (changes.length <= 3) {
        lines.push(...changes.map((c) => describeChange(c, treasury.id, treasury.currency, names)));
    }
    else {
        const count = (f) => changes.filter(f).length;
        const kinds = [
            ['إضافة', count((c) => !c.before)], ['تعديل', count((c) => !!c.before && !!c.after)], ['حذف', count((c) => !c.after)],
        ].filter(([, n]) => n).map(([k, n]) => `${k} ${n}`);
        const net = changes.reduce((s, c) => s + (c.after ? cashOn(c.after, treasury.id) : 0) - (c.before ? cashOn(c.before, treasury.id) : 0), 0);
        lines.push(`تغييرات في عملية واحدة: ${kinds.join(' · ')}`);
        lines.push(Math.abs(net) < 0.005 ? 'الرصيد لم يتغير' : `الرصيد ${net > 0 ? 'زاد' : 'نقص'} ${money(net, treasury.currency)}`);
    }
    if (actor)
        lines.push(`بواسطة: ${actor}`);
    return { title, body: lines.join('\n') };
}
//# sourceMappingURL=treasury-changes.js.map