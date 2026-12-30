import type { TrackedRequest } from './request-tracker';

export interface GroupableEvent { txid: string; at: Date }
export interface EventGroup<T> { events: T[]; actor?: string; actorId?: number }

const SETTLE_MS = 2_000; // مهلة ليظهر كل ما كُتب في نفس العملية
const MAX_WAIT_MS = 60_000; // طلب معلّق لا يحبس الإشعارات

/**
 * أحداث الطلب الواحد مجموعة واحدة. لو كان أكثر من طلب جارياً لحظة الحدث لا نخمّن:
 * التجميع بعملية قاعدة البيانات وبدون اسم. الأحداث التي لم ينته طلبها تُترك للدورة التالية.
 */
export function readyGroups<T extends GroupableEvent>(
  events: T[], during: (at: number) => TrackedRequest[], now: number,
): EventGroup<T>[] {
  const groups = new Map<string, EventGroup<T>>();
  const waiting = new Set<string>();
  for (const e of events) {
    const at = e.at.getTime();
    const reqs = during(at);
    const key = reqs.length === 1 ? `r${reqs[0].id}` : `t${e.txid}`;
    const busy = now - at < SETTLE_MS || reqs.some((r) => r.end === null);
    if (busy && now - at < MAX_WAIT_MS) waiting.add(key);
    const req = reqs.length === 1 ? reqs[0] : undefined;
    const g = groups.get(key) ?? { events: [], actor: req?.userName, actorId: req?.userId };
    g.events.push(e);
    groups.set(key, g);
  }
  return [...groups].filter(([k]) => !waiting.has(k)).map(([, g]) => g);
}
