import type { Watcher } from './watchers.config';

export const normName = (s: string) =>
  s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

export interface Resolved { watch: Map<number, string[]>; closers: Map<number, string[]>; problems: string[] }

/** يحوّل الأسماء إلى مستخدمين وخزن. اسم غير موجود أو مكرر = مشكلة، ولا نخمّن. */
export function resolveWatchers(
  watchers: Watcher[], users: { id: number; name: string }[], treasuries: { uid: string; name: string }[],
): Resolved {
  const watch = new Map<number, string[]>();
  const closers = new Map<number, string[]>();
  const problems: string[] = [];
  for (const w of watchers) {
    const found = users.filter((u) => normName(u.name) === normName(w.user));
    if (found.length !== 1) { problems.push(`user "${w.user}": ${found.length} matches`); continue; }
    const uids = w.treasuries.flatMap((name) => {
      const hits = treasuries.filter((t) => normName(t.name).includes(normName(name)));
      if (!hits.length) problems.push(`treasury "${name}": no match`);
      return hits.map((t) => t.uid);
    });
    const id = found[0].id;
    const add = (m: Map<number, string[]>) => m.set(id, [...new Set([...(m.get(id) ?? []), ...uids])]);
    add(watch);
    if (w.closing) add(closers);
  }
  return { watch, closers, problems };
}
