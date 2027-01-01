"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localDayStart = localDayStart;
exports.localDayEnd = localDayEnd;
exports.localDayRange = localDayRange;
exports.localDayOf = localDayOf;
exports.backdateNote = backdateNote;
const APP_TZ = process.env.APP_TZ || 'Africa/Cairo';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_DAY = 86_400_000;
function tzOffsetMs(at, tz) {
    try {
        const wall = at.toLocaleString('sv-SE', { timeZone: tz }).replace(' ', 'T');
        return new Date(`${wall}Z`).getTime() - at.getTime();
    }
    catch {
        return 0;
    }
}
function localDayStart(day, tz = APP_TZ) {
    const utcMidnight = new Date(`${day}T00:00:00Z`);
    const first = new Date(utcMidnight.getTime() - tzOffsetMs(utcMidnight, tz));
    return new Date(utcMidnight.getTime() - tzOffsetMs(first, tz));
}
function localDayEnd(day, tz = APP_TZ) {
    const next = new Date(new Date(`${day}T00:00:00Z`).getTime() + MS_DAY);
    return localDayStart(next.toISOString().slice(0, 10), tz);
}
function localDayRange(from, to, tz = APP_TZ) {
    const gte = from && DAY_RE.test(from) ? localDayStart(from, tz) : undefined;
    const lt = to && DAY_RE.test(to) ? localDayEnd(to, tz) : undefined;
    return gte || lt ? { gte, lt } : undefined;
}
function localDayOf(at, tz = APP_TZ) {
    return new Date(at.getTime() + tzOffsetMs(at, tz)).toISOString().slice(0, 10);
}
function backdateNote(date, now = new Date()) {
    if (!date)
        return '';
    const d = new Date(date);
    if (isNaN(d.getTime()))
        return '';
    const day = d.toISOString().slice(0, 10);
    return day === localDayOf(now) ? '' : ` — بتاريخ ${day}`;
}
//# sourceMappingURL=local-day.js.map