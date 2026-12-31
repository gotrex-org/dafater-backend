/**
 * صنف من مستند ممكن يتختار على أجزاء: كل جزء سطر تصفية لوحده بكميته، والباقي يفضل متاح
 * للاختيار. دالة صافية توزّع كمية المستند على أجزائه وتحسب الباقي.
 */
export interface SplitRow {
  id: number;
  /** null = كل الكمية (أو كل الباقي لو فيه أجزاء تانية) */
  qty: number | null;
  /** كمية المرحّل المثبّتة، و`null` = غير مرحّل */
  posted: number | null;
}

/** أقل من كده فرق كسور مش كمية. */
export const QTY_EPS = 1e-6;

/**
 * المرحّل ياخد كميته المثبّتة أولاً، وبعده المحدد بكمية بترتيب الإضافة، وآخرهم «كل الكمية».
 * فلو المستند كميته قلّت، مجموع الأجزاء عمره ما يعدّيها.
 */
export function splitQty(docQty: number, rows: SplitRow[]): { qty: Map<number, number>; left: number } {
  const qty = new Map<number, number>();
  let left = docQty;
  const rank = (r: SplitRow) => (r.posted != null ? 0 : r.qty != null ? 1 : 2);
  for (const r of [...rows].sort((a, b) => rank(a) - rank(b) || a.id - b.id)) {
    const q = r.posted ?? (r.qty != null && r.qty <= left + QTY_EPS ? r.qty : left);
    qty.set(r.id, q);
    left = Math.max(0, left - q);
  }
  return { qty, left: left <= QTY_EPS ? 0 : left };
}
