"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listed = exports.balance = exports.round = exports.ymd = exports.search = exports.paging = exports.period = exports.day = exports.id = exports.tool = exports.Parts = exports.MAX_ROWS = void 0;
exports.canUse = canUse;
exports.pageOf = pageOf;
exports.capLists = capLists;
const zod_1 = require("zod");
exports.MAX_ROWS = 50;
class Parts {
    constructor(list) {
        this.list = list;
    }
}
exports.Parts = Parts;
const tool = (t) => t;
exports.tool = tool;
function canUse(t, user) {
    if (t.primary)
        return user.isPrimary;
    if (t.granted)
        return user.isPrimary || user.views.includes(t.granted);
    if (user.admin)
        return true;
    const has = (v) => user.views.includes(v);
    return (t.views ?? []).some(has) && (!t.also || has(t.also));
}
const id = (what) => zod_1.z.string().min(1).max(60).describe(`معرّف ${what} كما رجع من أداة البحث، وليس الاسم`);
exports.id = id;
exports.day = zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}, 'التاريخ غير صحيح');
exports.period = {
    from: exports.day.optional().describe('من تاريخ، YYYY-MM-DD'),
    to: exports.day.optional().describe('إلى تاريخ (شامل)، YYYY-MM-DD'),
};
exports.paging = {
    page: zod_1.z.number().int().min(1).default(1).describe(`رقم الصفحة، ${exports.MAX_ROWS} سطراً في الصفحة`),
};
exports.search = zod_1.z.string().max(100).optional();
const ymd = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);
exports.ymd = ymd;
const round = (n) => {
    const v = Number(n) || 0;
    return (Math.sign(v) * Math.round(Math.abs(v) * 100)) / 100;
};
exports.round = round;
const balance = (n, currency = 'EGP') => {
    const v = (0, exports.round)(n);
    return { amount: Math.abs(v), currency, side: v > 0 ? 'عليه' : v < 0 ? 'له' : 'متزن' };
};
exports.balance = balance;
function pageOf(rows, page, map) {
    const from = (page - 1) * exports.MAX_ROWS;
    return (0, exports.listed)(rows.slice(from, from + exports.MAX_ROWS).map(map), rows.length, page);
}
const listed = (rows, total, page) => ({
    rows, total, page, pages: Math.max(1, Math.ceil(total / exports.MAX_ROWS)),
    ...(total > exports.MAX_ROWS ? { note: 'القائمة مقسمة على صفحات. لا تجمع أرقامها كإجمالي قبل قراءة كل الصفحات' } : {}),
});
exports.listed = listed;
function capLists(v) {
    if (Array.isArray(v)) {
        const rows = v.slice(0, exports.MAX_ROWS).map(capLists);
        return v.length > exports.MAX_ROWS ? { rows, total: v.length, note: `أول ${exports.MAX_ROWS} فقط من ${v.length}` } : rows;
    }
    if (v && typeof v === 'object' && !(v instanceof Date)) {
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, capLists(x)]));
    }
    return typeof v === 'number' ? (0, exports.round)(v) : v;
}
//# sourceMappingURL=tool.js.map