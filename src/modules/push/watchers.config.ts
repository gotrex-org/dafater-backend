/**
 * مَن تصله إشعارات أي خزنة. قرار المالك (2026-12-27): التحديد من هنا فقط، وليس من شاشات البرنامج.
 * user = اسم المستخدم المعروض كاملاً. treasuries = جزء من اسم الخزنة، وكل خزنة تطابقه تدخل.
 */
export interface Watcher { user: string; treasuries: string[] }

export const WATCHERS: Watcher[] = [
  { user: 'مازن عامر', treasuries: ['عبده باشا'] },
];
