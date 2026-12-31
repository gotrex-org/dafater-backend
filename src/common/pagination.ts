import { searchMatcher } from './text-search';

export interface PageMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
  all?: string;
}

export function pageParams(q: PageQuery) {
  const all = q.all === 'true';
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(q.pageSize) || 20));
  return { all, page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function buildPage<T>(data: T[], total: number, page: number, pageSize: number): Paginated<T> {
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

/**
 * Paginate any Prisma model delegate. `args` are the usual findMany args
 * (where / orderBy / include / select). `?all=true` returns the full list.
 */
export async function paginate<T>(
  model: { findMany: (args: any) => Promise<T[]>; count: (args: any) => Promise<number> },
  q: PageQuery,
  args: any = {},
): Promise<Paginated<T>> {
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

/**
 * نفس paginate مع بحث نصي بقواعد text-search (الهمزات، ة/ه، ى/ي، التشكيل، الأرقام
 * العربية). قاعدة البيانات لا تعرف هذه القواعد، فنقرأ حقول البحث فقط ونطابقها هنا
 * قبل تقسيم الصفحات، ثم نقرأ صفوف الصفحة المطلوبة كاملة — فيبقى العدد صحيحاً.
 */
export async function paginateSearch<T>(
  model: { findMany: (args: any) => Promise<T[]>; count: (args: any) => Promise<number> },
  q: PageQuery & { search?: string },
  args: any,
  select: any,
  fields: (row: any) => unknown[],
): Promise<Paginated<T>> {
  const match = searchMatcher(q.search);
  if (!match) return paginate(model, q, args);
  const light: any[] = await model.findMany({ where: args.where, orderBy: args.orderBy, select: { id: true, ...select } });
  const ids = light.filter((r) => match(fields(r))).map((r) => r.id);
  const { all, page, pageSize, skip, take } = pageParams(q);
  const pageIds = all ? ids : ids.slice(skip, skip + take);
  const rows: any[] = [];
  for (let i = 0; i < pageIds.length; i += 5000) { // حد عدد القيم في الاستعلام الواحد
    rows.push(...await model.findMany({ ...args, where: { id: { in: pageIds.slice(i, i + 5000) } } }));
  }
  const at = new Map(pageIds.map((id, i) => [id, i]));
  rows.sort((a, b) => at.get(a.id)! - at.get(b.id)!);
  return all ? buildPage(rows, rows.length, 1, Math.max(1, rows.length)) : buildPage(rows, ids.length, page, pageSize);
}
