/** «مهام معلقة» للمالك ولمن في القائمة فقط (قرار المالك 2026-12-31)، ولو كان غيرهم مديراً. الاسم المعروض كاملاً. */
const TASK_USERS = ['محمود فرحات', 'مازن عامر'];

export const seesTasks = (u: { name: string; isPrimary?: boolean; role?: string }) =>
  u.role !== 'CUSTOMER' && (!!u.isPrimary || TASK_USERS.includes(u.name.replace(/\s+/g, ' ').trim()));
