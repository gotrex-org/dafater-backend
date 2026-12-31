/**
 * مَن يستطيع ربط Claude بحسابه. التحديد من هنا فقط، وليس من شاشات البرنامج.
 * القيمة = اسم المستخدم المعروض كاملاً، كما في watchers.config.ts. حذف الاسم يوقف الربط بعد الرفع.
 * اسم مكرر أو غير موجود = لا ربط لأحد به.
 */
export const MCP_USERS: string[] = ['مازن عامر']; // قرار المستخدم 2026-12-31

const origin = (v: string | undefined, d: string) => (v || d).replace(/\/+$/, '');

/** عنوان الـ API كما يراه Claude، وعنوان الواجهة. على الموقع عنوان واحد. */
export const publicUrl = () => origin(process.env.MCP_PUBLIC_URL, 'https://abo-shama.com');
export const webUrl = () => origin(process.env.MCP_WEB_URL, publicUrl());
export const resourceUrl = () => `${publicUrl()}/api/mcp`;

export const CODE_MS = 5 * 60_000;
export const ACCESS_MS = 60 * 60_000;
export const REFRESH_MS = 30 * 24 * 3_600_000;
export const ENTRY_MS = 24 * 3_600_000;
