"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.netPartyChanges = netPartyChanges;
exports.composePartyMessages = composePartyMessages;
const treasury_changes_1 = require("./treasury-changes");
const MAX_SEPARATE = 3;
const cents = (n) => Math.round(n * 100);
function netPartyChanges(events, partyId) {
    return (0, treasury_changes_1.pairChanges)(events, (r) => r.partyId === partyId && (cents(r.debit) !== 0 || cents(r.credit) !== 0), (a, b) => a.type === b.type && a.date === b.date && cents(a.debit) === cents(b.debit) && cents(a.credit) === cents(b.credit), [(a, b) => a.type === b.type && a.date === b.date, (a, b) => a.type === b.type]);
}
const flow = (r, currency) => [
    cents(r.debit) ? `عليه ${(0, treasury_changes_1.money)(r.debit, currency)}` : '',
    cents(r.credit) ? `له ${(0, treasury_changes_1.money)(r.credit, currency)}` : '',
].filter(Boolean).join(' و');
const label = (r) => treasury_changes_1.TYPE_LABEL[r.type] ?? r.type;
function describe(c, currency) {
    if (c.before && c.after) {
        const from = flow(c.before, currency);
        const to = flow(c.after, currency);
        const moved = c.before.date !== c.after.date ? `\nالتاريخ من ${c.before.date} إلى ${c.after.date}` : '';
        return from === to ? `تعديل: ${to} · ${label(c.after)}${moved}` : `تعديل: ${label(c.after)}\nمن ${from} إلى ${to}${moved}`;
    }
    const r = (c.after ?? c.before);
    return `${c.after ? '' : 'حذف: '}${flow(r, currency)} · ${label(r)}`;
}
function summary(changes, currency) {
    const count = (f) => changes.filter(f).length;
    const kinds = [
        ['إضافة', count((c) => !c.before)], ['تعديل', count((c) => !!c.before && !!c.after)], ['حذف', count((c) => !c.after)],
    ].filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(' · ');
    const value = (r) => (r ? r.debit - r.credit : 0);
    const net = changes.reduce((s, c) => s + value(c.after) - value(c.before), 0);
    const effect = !cents(net) ? 'الرصيد لم يتغير' : `صافي الحركة: ${net > 0 ? 'عليه' : 'له'} ${(0, treasury_changes_1.money)(net, currency)}`;
    return `تغييرات في عملية واحدة: ${kinds}\n${effect}`;
}
function composePartyMessages(events, party, actor) {
    const ids = [...new Set(events.flatMap((e) => [e.before?.partyId, e.after?.partyId]).filter((x) => !!x))];
    const touched = ids.map((id) => ({ info: party(id), changes: netPartyChanges(events, id) })).filter((x) => x.changes.length);
    const by = actor ? `\nبواسطة: ${actor}` : '';
    if (touched.length > MAX_SEPARATE) {
        const names = touched.map((x) => x.info?.name ?? 'حساب محذوف');
        const rest = names.length - 5;
        return [{
                title: `حركة على ${names.length} ${names.length > 10 ? 'حساباً' : 'حسابات'}`,
                body: `${names.slice(0, 5).join('، ')}${rest > 0 ? ` و${rest} غيرها` : ''}${by}`,
                url: '/ledger',
            }];
    }
    return touched.map(({ info, changes }) => {
        const currency = info?.currency ?? 'EGP';
        const body = changes.length <= 3 ? changes.map((c) => describe(c, currency)).join('\n') : summary(changes, currency);
        return {
            title: info ? `حساب ${info.name}` : 'حساب محذوف',
            body: body + by,
            url: info ? `/ledger?p=${info.uid}` : '/ledger',
        };
    });
}
//# sourceMappingURL=party-changes.js.map