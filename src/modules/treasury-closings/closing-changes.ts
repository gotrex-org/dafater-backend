// ماذا حدث في الخزنة منذ آخر تقفيل. دوال صافية بدون قاعدة بيانات.
import { localDayOf } from '../../common/local-day';
import { CashRow, cashOn, Change, netChanges, RawEvent } from '../push/treasury-changes';

export interface ClosingEvent extends RawEvent { id: number; txid: string; at: Date; groupId: number | null; actor: string | null }

/** old = تغيير على حركة كانت موجودة وقت التقفيل، backdated = حركة جديدة بتاريخ أقدم من يوم التقفيل. */
export type ChangeKind = 'new' | 'old' | 'backdated';
export interface ClosingChange { change: Change; kind: ChangeKind; delta: number; at: Date; actor: string | null; group: Change[] }

export const round2 = (n: number) => Math.round(n * 100) / 100 || 0;
const on = (r: CashRow | undefined, treasuryId: number) => (r ? cashOn(r, treasuryId) : 0);

function kindOf(c: Change, closedAt: Date): ChangeKind {
  if (c.before) return c.before.createdAt && new Date(c.before.createdAt) <= closedAt ? 'old' : 'new';
  return c.after!.date < localDayOf(closedAt) ? 'backdated' : 'new';
}

/** أحداث العملية الواحدة معاً، فتعديل الفاتورة (حذف وإعادة تسجيل) تغيير واحد. */
export function changesSince(events: ClosingEvent[], treasuryId: number, closedAt: Date): ClosingChange[] {
  const groups = new Map<string, ClosingEvent[]>();
  for (const e of events) {
    const key = e.groupId ? `g${e.groupId}` : `t${e.txid}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.values()].flatMap((list) => {
    const group = netChanges(list, treasuryId);
    return group.map((change) => ({
      change, group, kind: kindOf(change, closedAt), at: list[list.length - 1].at, actor: list[0].actor,
      delta: round2(on(change.after, treasuryId) - on(change.before, treasuryId)),
    }));
  });
}

/** دخل وخرج الحركات الجديدة، وأثر التغييرات على الحركات القديمة. */
export function totals(changes: ClosingChange[], treasuryId: number) {
  let cashIn = 0, cashOut = 0, oldEffect = 0;
  for (const { change: { before, after }, kind, delta } of changes) {
    if (kind === 'old') { oldEffect += delta; continue; }
    // تعديل حركة جديدة يصحح إجمالي الدخل أو الخرج، ولا يُضاف مرتين
    cashIn += Math.max(on(after, treasuryId), 0) - Math.max(on(before, treasuryId), 0);
    cashOut += Math.max(-on(after, treasuryId), 0) - Math.max(-on(before, treasuryId), 0);
  }
  return { cashIn: round2(cashIn), cashOut: round2(cashOut), oldEffect: round2(oldEffect) };
}
