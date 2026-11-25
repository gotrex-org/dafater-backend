/**
 * صرف البضاعة FIFO لصنف واحد على كل المخازن — للتصفية برأس المال بالعربيات.
 *
 * كل وارد «دفعة» في طابور بالترتيب، وكل منصرف بيصرف من أقدم دفعة لسه فيها بضاعة، ولما
 * تخلص يكمّل من اللي بعدها. فاللي اتباع من عربية معيّنة معروف من غير ما يتكتب على الفاتورة.
 *
 *  • الوارد: فاتورة شراء (الدفعة بتاعتها مفتاحها رقم الفاتورة)، وتسوية بالزيادة، ومرتجع بيع
 *    مالوش فاتورة، ورجوع إعارة. الوارد اللي مالوش فاتورة شراء دفعة من غير مفتاح.
 *  • المنصرف: سطر فاتورة بيع (مفتاحه رقم السطر)، وتسوية بالنقص، وإعارة، ومرتجع شراء مالوش فاتورة.
 *  • بيع من غير رصيد بيستنى: أول وارد بعده بيكمّله الأول، فالبيع قبل الشراء بيتحسب بعد الشراء.
 *  • نفس اليوم: الوارد قبل المنصرف.
 */

export type FifoIn = { at: Date; seq: number; qty: number; lot: number | null };
export type FifoOut = { at: Date; seq: number; qty: number; saleItemId: number | null };

/** جزء من سطر بيع اتصرف من دفعة. lot = null معناها وارد مالوش فاتورة شراء. */
export type FifoTake = { saleItemId: number; lot: number | null; qty: number };

export function runFifo(ins: FifoIn[], outs: FifoOut[]) {
  type Ev = { at: number; seq: number; dir: 0 | 1; qty: number; lot?: number | null; saleItemId?: number | null };
  const events: Ev[] = [
    ...ins.filter((e) => e.qty > 0).map((e) => ({ at: e.at.getTime(), seq: e.seq, dir: 0 as const, qty: e.qty, lot: e.lot })),
    ...outs.filter((e) => e.qty > 0).map((e) => ({ at: e.at.getTime(), seq: e.seq, dir: 1 as const, qty: e.qty, saleItemId: e.saleItemId })),
  ];
  // التاريخ، ثم الوارد قبل المنصرف، ثم ترتيب الإدخال
  events.sort((a, b) => a.at - b.at || a.dir - b.dir || a.seq - b.seq);

  const EPS = 1e-9;
  const lots: { lot: number | null; left: number }[] = [];
  const waiting: { saleItemId: number | null; left: number }[] = [];
  const takes: FifoTake[] = [];
  const take = (saleItemId: number | null, lot: number | null, qty: number) => {
    if (saleItemId == null || qty <= EPS) return;
    takes.push({ saleItemId, lot, qty });
  };

  for (const e of events) {
    if (e.dir === 0) {
      let left = e.qty;
      // البيع اللي كان مستني رصيد بياخد من الوارد ده الأول
      while (left > EPS && waiting.length) {
        const w = waiting[0];
        const q = Math.min(left, w.left);
        take(w.saleItemId, e.lot ?? null, q);
        w.left -= q;
        left -= q;
        if (w.left <= EPS) waiting.shift();
      }
      if (left > EPS) lots.push({ lot: e.lot ?? null, left });
      continue;
    }
    let need = e.qty;
    while (need > EPS && lots.length) {
      const l = lots[0];
      const q = Math.min(need, l.left);
      take(e.saleItemId ?? null, l.lot, q);
      l.left -= q;
      need -= q;
      if (l.left <= EPS) lots.shift();
    }
    if (need > EPS) waiting.push({ saleItemId: e.saleItemId ?? null, left: need });
  }

  // اللي فاضل من كل فاتورة شراء في المخزن
  const remaining = new Map<number, number>();
  for (const l of lots) if (l.lot != null) remaining.set(l.lot, (remaining.get(l.lot) ?? 0) + l.left);
  // البيع اللي لسه مستني شراء
  const pending = new Map<number, number>();
  for (const w of waiting) if (w.saleItemId != null) pending.set(w.saleItemId, (pending.get(w.saleItemId) ?? 0) + w.left);
  return { takes, remaining, pending };
}
