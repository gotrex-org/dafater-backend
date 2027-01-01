import { latinDigits, norm, round3 } from '../text';

export interface Paper { docNo: string | null; docDate: string | null; docTotal: number | null }

const DAY = 86_400_000;

export const cleanNo = (s: string | null | undefined) => latinDigits(s ?? '').replace(/[\u200e\u200f]/g, '').trim().slice(0, 40) || null;

/** تاريخ الورقة مكتوب بخط اليد: لا يُقبل إلا لو قريب من يوم الرسالة. */
export function paperDay(s: string | null | undefined, sentDay: string): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const at = Date.parse(s);
  if (Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== s) return null;
  const late = (Date.parse(sentDay) - at) / DAY;
  return late >= -1 && late <= 60 ? s : null;
}

const money = (n: number) => round3(n).toLocaleString('en-US', { maximumFractionDigits: 2 });

/** فرق بين مجموع الأصناف وإجمالي الورقة، أو سعر ناقص يمنع المراجعة. null = مطابق أو لا يوجد إجمالي. */
export function totalProblem(rows: { qty: number; price: number | null }[], total: number | null): string | null {
  if (!total || !rows.length) return null;
  if (rows.some((r) => r.price === null)) return 'سعر بعض الأصناف غير واضح. راجعها مع الورقة';
  const sum = rows.reduce((s, r) => s + r.qty * r.price!, 0);
  return Math.abs(sum - total) <= 1 ? null : `مجموع الأصناف ${money(sum)}، والمكتوب في الورقة ${money(total)}. راجع الكميات والأسعار`;
}

interface Seen extends Pick<Paper, 'docNo'> { id: number; sentAt: Date; movements: { partyName: string | null }[] }

/** نفس رقم الإذن لنفس المورد في رسالة أخرى سُجلت. مورد غير مكتوب في إحداهما لا ينفي التكرار. */
export function sameDoc(m: Seen, recorded: Seen[]): Date | null {
  const no = norm(m.docNo);
  if (!no) return null;
  const party = (x: Seen) => norm(x.movements.find((r) => r.partyName)?.partyName);
  const mine = party(m);
  return recorded.find((x) => x.id !== m.id && norm(x.docNo) === no && (!mine || !party(x) || party(x) === mine))?.sentAt ?? null;
}
