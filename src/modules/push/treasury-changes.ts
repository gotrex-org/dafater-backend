// تحويل أحداث الخزنة الخام إلى تغييرات صافية ونص إشعار. دوال صافية بدون قاعدة بيانات.

export interface CashRow {
  type: string;
  date: string;
  createdAt?: string;
  partyId: number | null;
  categoryId: number | null;
  createdById: number | null;
  treasuryId: number | null;
  treasuryId2: number | null;
  cashIn: number;
  cashOut: number;
  cashIn2: number;
  cashOut2: number;
}
export interface RawEvent { before: CashRow | null; after: CashRow | null }
export interface Change { before?: CashRow; after?: CashRow }

export interface Names {
  party: (id: number) => string | undefined;
  category: (id: number) => string | undefined;
  treasury: (id: number) => string | undefined;
}

/** صافي أثر الحركة على خزنة واحدة: موجب = دخل، سالب = خرج. */
export function cashOn(r: CashRow, treasuryId: number): number {
  let n = 0;
  if (r.treasuryId === treasuryId) n += r.cashIn - r.cashOut;
  if (r.treasuryId2 === treasuryId) n += r.cashIn2 - r.cashOut2;
  return Math.round(n * 100) / 100;
}

const other = (r: CashRow, treasuryId: number) =>
  (r.treasuryId === treasuryId ? r.treasuryId2 : r.treasuryId) ?? null;

/**
 * تعديل الفاتورة يحذف حركاتها ويسجلها من جديد. المتطابق (same) يُلغى، والباقي يُقرن بأول
 * قاعدة تنطبق من rules فيصير تعديلاً واحداً. on = هل السطر يخص الخزنة أو الحساب.
 */
export function pairChanges<R>(
  events: { before: R | null; after: R | null }[],
  on: (r: R) => boolean,
  same: (a: R, b: R) => boolean,
  rules: ((a: R, b: R) => boolean)[],
): { before?: R; after?: R }[] {
  const removed: R[] = [];
  const added: R[] = [];
  const take = (list: R[], match: (r: R) => boolean) => {
    const i = list.findIndex(match);
    return i < 0 ? undefined : list.splice(i, 1)[0];
  };

  for (const e of events) {
    // حركة أُضيفت ثم عُدّلت أو حُذفت في نفس العملية: الوسيط لا يظهر
    if (e.before && on(e.before)) {
      const b = e.before;
      if (!take(added, (r) => same(r, b))) removed.push(b);
    }
    if (e.after && on(e.after)) {
      const a = e.after;
      if (!take(removed, (r) => same(r, a))) added.push(a);
    }
  }

  const out: { before?: R; after?: R }[] = [];
  for (const rule of rules) {
    for (const b of [...removed]) {
      const a = take(added, (r) => rule(r, b));
      if (a) { removed.splice(removed.indexOf(b), 1); out.push({ before: b, after: a }); }
    }
  }
  return [...out, ...added.map((after) => ({ after })), ...removed.map((before) => ({ before }))];
}

/** صافي تغييرات خزنة. القرن بالنوع والطرف، ثم النوع، ثم الطرف. */
export function netChanges(events: RawEvent[], treasuryId: number): Change[] {
  return pairChanges<CashRow>(
    events,
    (r) => cashOn(r, treasuryId) !== 0,
    (a, b) => cashOn(a, treasuryId) === cashOn(b, treasuryId) && a.type === b.type && a.date === b.date &&
      a.partyId === b.partyId && a.categoryId === b.categoryId && other(a, treasuryId) === other(b, treasuryId),
    [
      (a, b) => a.type === b.type && a.partyId === b.partyId,
      (a, b) => a.type === b.type,
      (a, b) => a.partyId !== null && a.partyId === b.partyId,
    ],
  );
}

// أنواع محفوظة بالإنجليزية في Transaction.type
export const TYPE_LABEL: Record<string, string> = {
  commission: 'عمولة', driverFreight: 'ناولون سائق', driverTea: 'شاي سائق', driverWeightDiff: 'فرق وزن',
  truckWeightDiff: 'فرق وزن', truckDelay: 'عطلة عربية', loanReturn: 'رد سلفة', loanDebt: 'سلفة',
};

export function money(n: number, currency: string): string {
  return `${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency === 'USD' ? '$' : 'ج'}`;
}

const flow = (n: number, currency: string) => `${n > 0 ? 'دخل' : 'خرج'} ${money(n, currency)}`;

function label(r: CashRow, treasuryId: number, names: Names): string {
  const parts = [TYPE_LABEL[r.type] ?? r.type];
  const party = r.partyId ? names.party(r.partyId) : undefined;
  const category = r.categoryId ? names.category(r.categoryId) : undefined;
  const otherId = other(r, treasuryId);
  const otherName = otherId && otherId !== treasuryId ? names.treasury(otherId) : undefined;
  if (party) parts.push(party);
  if (category) parts.push(category);
  if (otherName) parts.push(`${cashOn(r, treasuryId) > 0 ? 'من' : 'إلى'} ${otherName}`);
  return parts.join(' · ');
}

export function describeChange(c: Change, treasuryId: number, currency: string, names: Names): string {
  if (c.before && c.after) {
    const from = cashOn(c.before, treasuryId);
    const to = cashOn(c.after, treasuryId);
    const what = label(c.after, treasuryId, names);
    if (from !== to) return `تعديل: ${what}\nمن ${flow(from, currency)} إلى ${flow(to, currency)}`;
    const old = label(c.before, treasuryId, names);
    const changes = [
      old !== what ? `كانت: ${old}` : '',
      c.before.date !== c.after.date ? `التاريخ من ${c.before.date} إلى ${c.after.date}` : '',
    ].filter(Boolean);
    return [`تعديل: ${flow(to, currency)} · ${what}`, ...changes].join('\n');
  }
  const r = (c.after ?? c.before)!;
  return `${c.after ? '' : 'حذف: '}${flow(cashOn(r, treasuryId), currency)} · ${label(r, treasuryId, names)}`;
}

/** نص الإشعار، أو null لو لم يتغير شيء في الخزنة. */
export function composeMessage(
  changes: Change[],
  treasury: { id: number; name: string; currency: string },
  names: Names,
  actor?: string,
): { title: string; body: string } | null {
  if (!changes.length) return null;
  const title = /^(ال)?خز/.test(treasury.name.trim()) ? treasury.name.trim() : `خزنة ${treasury.name.trim()}`;
  const lines: string[] = [];
  if (changes.length <= 3) {
    lines.push(...changes.map((c) => describeChange(c, treasury.id, treasury.currency, names)));
  } else {
    const count = (f: (c: Change) => boolean) => changes.filter(f).length;
    const kinds = [
      ['إضافة', count((c) => !c.before)], ['تعديل', count((c) => !!c.before && !!c.after)], ['حذف', count((c) => !c.after)],
    ].filter(([, n]) => n).map(([k, n]) => `${k} ${n}`);
    const net = changes.reduce((s, c) =>
      s + (c.after ? cashOn(c.after, treasury.id) : 0) - (c.before ? cashOn(c.before, treasury.id) : 0), 0);
    lines.push(`تغييرات في عملية واحدة: ${kinds.join(' · ')}`);
    lines.push(Math.abs(net) < 0.005 ? 'الرصيد لم يتغير' : `الرصيد ${net > 0 ? 'زاد' : 'نقص'} ${money(net, treasury.currency)}`);
  }
  if (actor) lines.push(`بواسطة: ${actor}`);
  return { title, body: lines.join('\n') };
}
