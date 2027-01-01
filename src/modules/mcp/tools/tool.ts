import { z } from 'zod';
import type { SessionUser } from '../../../auth/auth-user';

export const MAX_ROWS = 50;

/**
 * أداة يراها Claude. تظهر لمن يفتح الشاشة المقابلة فقط:
 *  - views: يكفي واحدة منها، والمدير يمر (نفس PermissionsGuard)
 *  - also: صلاحية فرعية تلزم معها
 *  - primary: للمالك وحده (نفس PrimaryGuard)
 * النتيجة حقول مكتوبة صراحة في كل أداة. لا تمرّر صف قاعدة البيانات كما هو: فيه تكاليف وأرباح.
 */
export interface McpTool<S extends z.ZodRawShape = any> {
  name: string;
  title: string;
  description: string;
  input: S;
  views?: string[];
  also?: string;
  primary?: boolean;
  /** صلاحية يعطيها المالك بالاسم، ولا يمر بها المدير (نفس WhatsAppGuard) */
  granted?: string;
  /** يجهّز حركة، فليس قراءة فقط */
  prepares?: boolean;
  run(args: z.objectOutputType<S, z.ZodTypeAny>, user: SessionUser): Promise<unknown>;
}

/** نتيجة فيها صور. غيرها يرجع JSON. */
export class Parts { constructor(readonly list: ({ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string })[]) {} }

export const tool = <S extends z.ZodRawShape>(t: McpTool<S>): McpTool => t as McpTool;

export function canUse(t: Pick<McpTool, 'views' | 'also' | 'primary' | 'granted'>, user: SessionUser): boolean {
  if (t.primary) return user.isPrimary;
  if (t.granted) return user.isPrimary || user.views.includes(t.granted);
  if (user.admin) return true;
  const has = (v: string) => user.views.includes(v);
  return (t.views ?? []).some(has) && (!t.also || has(t.also));
}

export const id = (what: string) => z.string().min(1).max(60).describe(`معرّف ${what} كما رجع من أداة البحث، وليس الاسم`);
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v; // ‏30 فبراير ليس يوماً
}, 'التاريخ غير صحيح');
export const period = {
  from: day.optional().describe('من تاريخ، YYYY-MM-DD'),
  to: day.optional().describe('إلى تاريخ (شامل)، YYYY-MM-DD'),
};
export const paging = {
  page: z.number().int().min(1).default(1).describe(`رقم الصفحة، ${MAX_ROWS} سطراً في الصفحة`),
};
export const search = z.string().max(100).optional();

export const ymd = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : null);
export const round = (n: unknown) => {
  const v = Number(n) || 0;
  return (Math.sign(v) * Math.round(Math.abs(v) * 100)) / 100; // السالب مثل الموجب
};

/** الرصيد كما يُقرأ في الكشف: مدين = عليه، دائن = له. */
export const balance = (n: unknown, currency = 'EGP') => {
  const v = round(n);
  return { amount: Math.abs(v), currency, side: v > 0 ? 'عليه' : v < 0 ? 'له' : 'متزن' };
};

export function pageOf<T, R>(rows: T[], page: number, map: (r: T) => R) {
  const from = (page - 1) * MAX_ROWS;
  return listed(rows.slice(from, from + MAX_ROWS).map(map), rows.length, page);
}

export const listed = <R>(rows: R[], total: number, page: number) => ({
  rows, total, page, pages: Math.max(1, Math.ceil(total / MAX_ROWS)),
  ...(total > MAX_ROWS ? { note: 'القائمة مقسمة على صفحات. لا تجمع أرقامها كإجمالي قبل قراءة كل الصفحات' } : {}),
});

/** التقارير ترجع كاملة، لكن بقوائم مقصوصة مع ذكر عدد ما لم يُعرض. */
export function capLists(v: unknown): unknown {
  if (Array.isArray(v)) {
    const rows = v.slice(0, MAX_ROWS).map(capLists);
    return v.length > MAX_ROWS ? { rows, total: v.length, note: `أول ${MAX_ROWS} فقط من ${v.length}` } : rows;
  }
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, capLists(x)]));
  }
  return typeof v === 'number' ? round(v) : v;
}
