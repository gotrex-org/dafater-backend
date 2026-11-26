import { BadRequestException } from '@nestjs/common';
import { InvoiceKind, Prisma } from '@prisma/client';

type Db = Prisma.TransactionClient;

/**
 * رصيد الصنف. `warehouseId` اختياري: من غيره بيرجّع الإجمالي الموجود في كل
 * المخازن مع بعض — وده اللي بيتعرض في كارت الصنف.
 *
 * `excludeInvoiceId`: يستبعد فاتورة بعينها — لما بنعدّل فاتورة بيع بنقيس الرصيد
 * من غير كمياتها القديمة. الفاتورة الوهمية والمعلقة مالهمش أي تأثير على الرصيد.
 */
export async function computeStock(db: Db, productId: number, warehouseId?: number, excludeInvoiceId?: number): Promise<number> {
  // `undefined` في شرط Prisma معناها «متفلترش بالحقل ده» — فنفس الكود بيخدم
  // مخزن واحد والإجمالي.
  const items = await db.invoiceItem.findMany({
    where: {
      productId,
      invoice: { warehouseId, fake: false, pending: false },
      ...(excludeInvoiceId ? { invoiceId: { not: excludeInvoiceId } } : {}),
    },
    select: { qty: true, invoice: { select: { kind: true } } },
  });
  let qty = 0;
  for (const it of items) qty += it.invoice.kind === 'PURCHASE' ? it.qty : -it.qty;
  // Returns move stock the opposite way to the sale/purchase they reverse: a SALE return
  // brings goods back (qty +), a PURCHASE return sends goods out to the supplier (qty -).
  const returnItems = await db.returnItem.findMany({
    where: { productId, return: { warehouseId } },
    select: { qty: true, return: { select: { kind: true } } },
  });
  for (const it of returnItems) qty += it.return.kind === 'SALE' ? it.qty : -it.qty;
  const adj = await db.adjustment.aggregate({
    where: { productId, warehouseId },
    _sum: { qty: true },
  });
  qty += adj._sum.qty || 0;
  const loans = await db.loan.findMany({
    where: { productId, warehouseId },
    select: { qty: true, returnedQty: true },
  });
  for (const loan of loans) {
    qty -= loan.qty;
    qty += loan.returnedQty ?? 0;
  }
  return qty;
}

const EPS = 1e-9;
const fmtQty = (n: number) => Number(n.toFixed(3)).toLocaleString('en-US');

/**
 * البيع من رصيد فعلي فقط: كل صنف في فاتورة البيع لازم كميته تكون موجودة في مخزن
 * الفاتورة. أصناف الخدمة (نولون، تخليص…) مالهاش مخزون فمش بتتفحص.
 *
 * عند التعديل (`invoiceId` + `previous`): الرصيد بيتقاس من غير كميات الفاتورة نفسها،
 * والصنف اللي كميته ما زادتش في نفس المخزن بيعدّي — عشان تعديل فاتورة قديمة (ملاحظة،
 * سعر…) ما يقفش بسبب رصيد كان سالب من قبل المنع.
 */
export async function assertSaleStock(
  db: Db,
  args: {
    kind: InvoiceKind;
    warehouseId: number;
    items: { productId: string; qty: number }[];
    invoiceId?: number;
    previous?: { warehouseId: number; items: { productId: number; qty: number }[]; effective: boolean };
  },
) {
  if (args.kind !== InvoiceKind.SALE) return;

  const products = await db.product.findMany({
    where: { uid: { in: [...new Set(args.items.map((i) => i.productId))] } },
    select: { id: true, uid: true, name: true, service: true },
  });
  const byUid = new Map(products.map((p) => [p.uid, p]));

  // نفس الصنف ممكن يتكرر في أكتر من سطر — الفحص على مجموعه.
  const need = new Map<number, number>();
  for (const it of args.items) {
    const p = byUid.get(it.productId);
    if (!p || p.service || !(it.qty > 0)) continue;
    need.set(p.id, (need.get(p.id) ?? 0) + it.qty);
  }

  const before = new Map<number, number>();
  if (args.previous?.effective && args.previous.warehouseId === args.warehouseId) {
    for (const it of args.previous.items) before.set(it.productId, (before.get(it.productId) ?? 0) + it.qty);
  }

  const short: string[] = [];
  for (const [productId, qty] of need) {
    if (qty <= (before.get(productId) ?? 0) + EPS) continue;
    const available = await computeStock(db, productId, args.warehouseId, args.invoiceId);
    if (qty > available + EPS) {
      const name = products.find((p) => p.id === productId)?.name ?? '';
      short.push(`${name}: المطلوب ${fmtQty(qty)} والمتاح ${fmtQty(Math.max(available, 0))}`);
    }
  }
  if (short.length) {
    throw new BadRequestException(
      `الرصيد في المخزن لا يكفي. ${short.join(' · ')}. يمكن حفظ الفاتورة معلقة وترحيلها عند توفر الرصيد`,
    );
  }
}
