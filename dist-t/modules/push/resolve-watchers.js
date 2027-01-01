"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normName = void 0;
exports.resolveWatchers = resolveWatchers;
const normName = (s) => s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
exports.normName = normName;
function resolveWatchers(watchers, users, treasuries) {
    const watch = new Map();
    const closers = new Map();
    const problems = [];
    for (const w of watchers) {
        const found = users.filter((u) => (0, exports.normName)(u.name) === (0, exports.normName)(w.user));
        if (found.length !== 1) {
            problems.push(`user "${w.user}": ${found.length} matches`);
            continue;
        }
        const uids = w.treasuries.flatMap((name) => {
            const hits = treasuries.filter((t) => (0, exports.normName)(t.name).includes((0, exports.normName)(name)));
            if (!hits.length)
                problems.push(`treasury "${name}": no match`);
            return hits.map((t) => t.uid);
        });
        const id = found[0].id;
        const add = (m) => m.set(id, [...new Set([...(m.get(id) ?? []), ...uids])]);
        add(watch);
        if (w.closing)
            add(closers);
    }
    return { watch, closers, problems };
}
//# sourceMappingURL=resolve-watchers.js.map