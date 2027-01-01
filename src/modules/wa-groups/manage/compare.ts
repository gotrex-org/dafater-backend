import { norm } from '../text';
import type { Direction } from '../read/rules';

export interface Told { id: number; day: string; direction: Direction; productId: number | null; item: string; qty: number; vehicleNo: string | null; recordUid: string | null }
export interface Recorded { uid: string; type: 'MANIFEST' | 'PURCHASE' | 'ADJUSTMENT'; no: string | null; day: string; direction: Direction; item: string; productId: number | null; qty: number; vehicleNo: string | null }
export type State = 'MATCH' | 'DIFF' | 'MISSING';
export interface Compared { state: State; record: Pick<Recorded, 'uid' | 'type' | 'no' | 'day' | 'qty'> | null }

const DAY = 86_400_000;
const WINDOW = 2; // البضاعة قد تُسجل في دفاتر بعد الرسالة بيوم أو يومين
const plate = (s: string | null) => norm(s).replace(/[^\p{L}\p{N}]/gu, '');

/** يقارن ما في الرسائل بالمسجل في دفاتر. كل سطر مسجل يُستخدم مرة واحدة، والأقرب أولاً. */
export function compare(told: Told[], recorded: Recorded[]): Map<number, Compared> {
  const pairs: { t: Told; i: number; score: number }[] = [];
  for (const t of told) {
    recorded.forEach((r, i) => {
      if (t.direction !== r.direction) return;
      const sameItem = t.productId && r.productId ? t.productId === r.productId : norm(t.item) === norm(r.item);
      if (!sameItem) return;
      const mine = t.recordUid === r.uid;
      if (t.recordUid && !mine) return;
      const apart = Math.abs(Date.parse(t.day) - Date.parse(r.day)) / DAY;
      if (!mine && apart > WINDOW) return;
      const tp = plate(t.vehicleNo); const rp = plate(r.vehicleNo);
      const sameCar = !!tp && !!rp && (tp.includes(rp) || rp.includes(tp));
      // عربية أخرى معروفة بكمية مختلفة: حمولة أخرى
      if (!mine && tp && rp && !sameCar && t.qty !== r.qty) return;
      pairs.push({ t, i, score: (mine ? 1000 : 0) + (sameCar ? 100 : 0) + (t.qty === r.qty ? 50 : 0) - apart });
    });
  }
  pairs.sort((a, b) => b.score - a.score || a.t.id - b.t.id || a.i - b.i);
  const used = new Set<number>();
  const out = new Map<number, Compared>();
  for (const { t, i } of pairs) {
    if (used.has(i) || out.has(t.id)) continue;
    used.add(i);
    const { uid, type, no, day, qty } = recorded[i];
    out.set(t.id, { state: Math.abs(qty - t.qty) < 0.001 ? 'MATCH' : 'DIFF', record: { uid, type, no, day, qty } });
  }
  for (const t of told) if (!out.has(t.id)) out.set(t.id, { state: 'MISSING', record: null });
  return out;
}
