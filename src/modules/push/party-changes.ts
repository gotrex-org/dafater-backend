// أحداث حسابات الأطراف إلى نص إشعار. دوال صافية بدون قاعدة بيانات.
import { money, pairChanges, TYPE_LABEL } from './treasury-changes';

export interface PartyRow {
  type: string;
  date: string;
  partyId: number;
  createdById: number | null;
  debit: number;
  credit: number;
}
export interface PartyRawEvent { before: PartyRow | null; after: PartyRow | null }
export interface PartyChange { before?: PartyRow; after?: PartyRow }
export interface PartyInfo { uid: string; name: string; currency: string }
export interface PartyMessage { title: string; body: string; url: string }

const MAX_SEPARATE = 3;
const cents = (n: number) => Math.round(n * 100);

export function netPartyChanges(events: PartyRawEvent[], partyId: number): PartyChange[] {
  return pairChanges<PartyRow>(
    events,
    (r) => r.partyId === partyId && (cents(r.debit) !== 0 || cents(r.credit) !== 0),
    (a, b) => a.type === b.type && a.date === b.date && cents(a.debit) === cents(b.debit) && cents(a.credit) === cents(b.credit),
    [(a, b) => a.type === b.type && a.date === b.date, (a, b) => a.type === b.type],
  );
}

const flow = (r: PartyRow, currency: string) => [
  cents(r.debit) ? `عليه ${money(r.debit, currency)}` : '',
  cents(r.credit) ? `له ${money(r.credit, currency)}` : '',
].filter(Boolean).join(' و');

const label = (r: PartyRow) => TYPE_LABEL[r.type] ?? r.type;

function describe(c: PartyChange, currency: string): string {
  if (c.before && c.after) {
    const from = flow(c.before, currency);
    const to = flow(c.after, currency);
    const moved = c.before.date !== c.after.date ? `\nالتاريخ من ${c.before.date} إلى ${c.after.date}` : '';
    return from === to ? `تعديل: ${to} · ${label(c.after)}${moved}` : `تعديل: ${label(c.after)}\nمن ${from} إلى ${to}${moved}`;
  }
  const r = (c.after ?? c.before)!;
  return `${c.after ? '' : 'حذف: '}${flow(r, currency)} · ${label(r)}`;
}

function summary(changes: PartyChange[], currency: string): string {
  const count = (f: (c: PartyChange) => boolean) => changes.filter(f).length;
  const kinds = [
    ['إضافة', count((c) => !c.before)], ['تعديل', count((c) => !!c.before && !!c.after)], ['حذف', count((c) => !c.after)],
  ].filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(' · ');
  const value = (r?: PartyRow) => (r ? r.debit - r.credit : 0);
  const net = changes.reduce((s, c) => s + value(c.after) - value(c.before), 0);
  const effect = !cents(net) ? 'الرصيد لم يتغير' : `صافي الحركة: ${net > 0 ? 'عليه' : 'له'} ${money(net, currency)}`;
  return `تغييرات في عملية واحدة: ${kinds}\n${effect}`;
}

/** إشعارات عملية واحدة: إشعار لكل حساب تغيّر، أو إشعار واحد ملخص لو الحسابات كثيرة. */
export function composePartyMessages(
  events: PartyRawEvent[], party: (id: number) => PartyInfo | undefined, actor?: string,
): PartyMessage[] {
  const ids = [...new Set(events.flatMap((e) => [e.before?.partyId, e.after?.partyId]).filter((x): x is number => !!x))];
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
