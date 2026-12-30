/**
 * مَن تصله إشعارات أي خزنة. قرار المالك (2026-12-27): التحديد من هنا فقط، وليس من شاشات البرنامج.
 * user = اسم المستخدم المعروض كاملاً. treasuries = جزء من اسم الخزنة، وكل خزنة تطابقه تدخل.
 */
// closing = تظهر له شاشة تقفيل نفس الخزن. لا تظهر لغيره ولو كان مديراً.
export interface Watcher { user: string; treasuries: string[]; closing?: boolean }

/** مَن تصله حركة كل حسابات الأطراف: المالك (قرار 2026-12-30)، ما عدا ما يسجله بنفسه. */
export const ACCOUNT_WATCHERS = { isPrimary: true };

export const WATCHERS: Watcher[] = [
  { user: 'مازن عامر', treasuries: ['عبده باشا', 'الرئيسية'], closing: true },
];
