// مدة جلسة الدخول. السيرفر هو المرجع: البراوزر ممكن يتقفل أو اللابتوب ينام والعداد اللي
// في الصفحة يقف، فالانتهاء لازم يتحسب هنا من آخر طلب فعلي.
const num = (v: string | undefined, d: number) => (v && Number(v) > 0 ? Number(v) : d);

/** من غير أي طلب للمدة دي = الجلسة انتهت (نفس عداد الخمول في الواجهة). */
export const SESSION_IDLE_MS = num(process.env.SESSION_IDLE_MINUTES, 30) * 60_000;
/** أقصى عمر للجلسة من وقت الدخول، حتى لو فيه حركة. */
export const SESSION_MAX_MS = num(process.env.SESSION_MAX_HOURS, 12) * 3_600_000;
/** ما بنكتبش lastSeenAt مع كل طلب — كفاية مرة كل المدة دي. */
export const SESSION_TOUCH_MS = 30_000;
