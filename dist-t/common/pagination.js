"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pageParams = pageParams;
exports.buildPage = buildPage;
exports.paginate = paginate;
exports.paginateSearch = paginateSearch;
const text_search_1 = require("./text-search");
function pageParams(q) {
    const all = q.all === 'true';
    const page = Math.max(1, Number(q.page) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(q.pageSize) || 20));
    return { all, page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
function buildPage(data, total, page, pageSize) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return {
        data,
        meta: {
            total,
            page,
            pageSize,
            totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1,
        },
    };
}
async function paginate(model, q, args = {}) {
    const { all, page, pageSize, skip, take } = pageParams(q);
    if (all) {
        const data = await model.findMany(args);
        return buildPage(data, data.length, 1, Math.max(1, data.length));
    }
    const [data, total] = await Promise.all([
        model.findMany({ ...args, skip, take }),
        model.count({ where: args.where }),
    ]);
    return buildPage(data, total, page, pageSize);
}
async function paginateSearch(model, q, args, select, fields) {
    const match = (0, text_search_1.searchMatcher)(q.search);
    if (!match)
        return paginate(model, q, args);
    const light = await model.findMany({ where: args.where, orderBy: args.orderBy, select: { id: true, ...select } });
    const ids = light.filter((r) => match(fields(r))).map((r) => r.id);
    const { all, page, pageSize, skip, take } = pageParams(q);
    const pageIds = all ? ids : ids.slice(skip, skip + take);
    const rows = [];
    for (let i = 0; i < pageIds.length; i += 5000) {
        rows.push(...await model.findMany({ ...args, where: { id: { in: pageIds.slice(i, i + 5000) } } }));
    }
    const at = new Map(pageIds.map((id, i) => [id, i]));
    rows.sort((a, b) => at.get(a.id) - at.get(b.id));
    return all ? buildPage(rows, rows.length, 1, Math.max(1, rows.length)) : buildPage(rows, ids.length, page, pageSize);
}
//# sourceMappingURL=pagination.js.map