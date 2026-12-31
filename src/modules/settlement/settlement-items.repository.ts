import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QTY_EPS, splitQty } from './item-split';

/** تطبيع للبحث: «فريده» تلاقي «فريدة»، و«احمد» تلاقي «أحمد». */
export function normalizeAr(s: string) {
  return (s || '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ً-ْـ]/g, '')
    .trim()
    .toLowerCase();
}

/** مستند الشراء: فاتورة شراء، أو عملية بيع خارجي (الشراء فيها من المورد بـ buyPrice). */
export type DocKind = 'invoice' | 'deal';

/** مرجع صنف من الشاشة: uid المستند والصنف، و`kind` = 'deal' للبيع الخارجي. */
export interface ItemRefInput {
  invoiceId: string;
  productId: string;
  kind?: DocKind;
  /** كمية معينة من الصنف — بدونها كل الكمية */
  qty?: number | null;
}

/** نفس المرجع بالـ ids — واحد بس من invoiceId و dealId. */
export interface ItemKey {
  invoiceId: number | null;
  dealId: number | null;
  productId: number;
}

/** المرجع ومعاه كمية الصنف في المستند كله والكمية المطلوبة (null = كل الباقي). */
export interface ResolvedItem extends ItemKey {
  docQty: number;
  qty: number | null;
}

/** سطر PartnerItem للتوزيع: المرحّل بكميته المثبّتة. */
export const splitRow = (r: { id: number; qty: number | null; postingId: number | null; postedQty: number | null; postedAmount: number | null }) => ({
  id: r.id, qty: r.qty, posted: r.postingId != null && r.postedAmount != null ? r.postedQty : null,
});

/** سطر شراء موحّد من فاتورة أو بيع خارجي. */
export interface PurchaseLine {
  kind: DocKind;
  docId: number;
  docUid: string;
  no: string;
  date: Date;
  supplierName: string;
  buyer: string | null;
  productId: number;
  product: { uid: string; name: string; unit: string | null };
  qty: number;
}

const PURCHASE = { kind: 'PURCHASE' as const, fake: false, pending: false };
const DEAL_BUY_TX = 'شراء خارجي';

// «سجّلها»: أول مستخدم سجّل حركة المستند — الفاتورة والبيع الخارجي مالهمش createdBy
// خاص بيهم، وحركاتهم بتتعمل باسم اللي سجّلهم.
const BUYER = {
  where: { createdById: { not: null } },
  select: { createdBy: { select: { name: true } } },
  orderBy: { id: 'asc' as const },
  take: 1,
};

const dateRange = (from?: Date, to?: Date) =>
  (from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {});

/**
 * أصناف التصفية الثابتة (PartnerItem): صنف من فاتورة شراء أو من بيع خارجي، مش
 * المستند كله. أي مستند حقيقي ينفع — الاختيار بالصنف نفسه، مش بمورد الاسم.
 */
@Injectable()
export class SettlementItemsRepository {
  constructor(private prisma: PrismaService) {}

  /** الأصناف المختارة للاسم، ومعاها أسطر الصنف في المستند (الكمية والسعر). */
  selected(partnerId: number) {
    return this.prisma.partnerItem.findMany({
      where: { partnerId },
      include: {
        product: { select: { uid: true, name: true, unit: true } },
        posting: { select: { uid: true, no: true, date: true } },
        invoice: {
          select: {
            id: true, uid: true, no: true, date: true, currency: true,
            party: { select: { name: true } },
            items: { select: { productId: true, qty: true, price: true } },
            transactions: BUYER,
          },
        },
        deal: {
          select: {
            id: true, uid: true, no: true, date: true,
            supplier: { select: { name: true, currency: true } },
            items: { select: { productId: true, qty: true, buyPrice: true } },
            // حركة «شراء خارجي» — سعرها بالجنيه من دورة الدولار، و«سجّلها» منها
            transactions: { where: { type: DEAL_BUY_TX }, select: { id: true, createdBy: { select: { name: true } } } },
          },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  /** أسطر الشراء (غير الخدمية) في الفترة من الفواتير والبيع الخارجي — البحث بالاسم بعدها. */
  async purchaseLines(from?: Date, to?: Date): Promise<PurchaseLine[]> {
    const [inv, deal] = await Promise.all([
      this.prisma.invoiceItem.findMany({
        where: { product: { service: false }, invoice: { ...PURCHASE, ...dateRange(from, to) } },
        select: {
          qty: true, productId: true,
          product: { select: { uid: true, name: true, unit: true } },
          invoice: { select: { id: true, uid: true, no: true, date: true, party: { select: { name: true } }, transactions: BUYER } },
        },
      }),
      this.prisma.dealItem.findMany({
        where: { product: { service: false }, deal: dateRange(from, to) },
        select: {
          qty: true, productId: true,
          product: { select: { uid: true, name: true, unit: true } },
          deal: { select: { id: true, uid: true, no: true, date: true, supplier: { select: { name: true } }, transactions: BUYER } },
        },
      }),
    ]);
    const lines: PurchaseLine[] = [
      ...inv.map((l) => ({
        kind: 'invoice' as const, docId: l.invoice.id, docUid: l.invoice.uid, no: l.invoice.no,
        date: l.invoice.date, supplierName: l.invoice.party?.name ?? '',
        buyer: l.invoice.transactions[0]?.createdBy?.name ?? null,
        productId: l.productId, product: l.product, qty: l.qty,
      })),
      ...deal.map((l) => ({
        kind: 'deal' as const, docId: l.deal.id, docUid: l.deal.uid, no: l.deal.no,
        date: l.deal.date, supplierName: l.deal.supplier?.name ?? '',
        buyer: l.deal.transactions[0]?.createdBy?.name ?? null,
        productId: l.productId, product: l.product, qty: l.qty,
      })),
    ];
    return lines.sort((a, b) => b.date.getTime() - a.date.getTime() || b.docId - a.docId);
  }

  marks(partnerId: number, invoiceIds: number[], dealIds: number[]) {
    return this.prisma.partnerItem.findMany({
      where: { partnerId, OR: [{ invoiceId: { in: invoiceIds } }, { dealId: { in: dealIds } }] },
      select: {
        id: true, uid: true, invoiceId: true, dealId: true, productId: true, approved: true, qty: true,
        postingId: true, postedQty: true, postedAmount: true,
      },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * المراجع بالـ uid → ids، بعد التأكد إن المستند حقيقي والصنف فيه. القيد هنا لأن
   * الـ API مدخل مستقل عن الشاشة.
   */
  async resolve(refs: ItemRefInput[]): Promise<ResolvedItem[]> {
    const invRefs = refs.filter((r) => r.kind !== 'deal');
    const dealRefs = refs.filter((r) => r.kind === 'deal');
    const [invLines, dealLines] = await Promise.all([
      this.prisma.invoiceItem.findMany({
        where: {
          product: { uid: { in: invRefs.map((p) => p.productId) }, service: false },
          invoice: { ...PURCHASE, uid: { in: invRefs.map((p) => p.invoiceId) } },
        },
        select: { invoiceId: true, productId: true, qty: true, invoice: { select: { uid: true } }, product: { select: { uid: true } } },
      }),
      this.prisma.dealItem.findMany({
        where: {
          product: { uid: { in: dealRefs.map((p) => p.productId) }, service: false },
          deal: { uid: { in: dealRefs.map((p) => p.invoiceId) } },
        },
        select: { dealId: true, productId: true, qty: true, deal: { select: { uid: true } }, product: { select: { uid: true } } },
      }),
    ]);
    // الصنف ممكن يتكرر في أكتر من سطر في نفس المستند — الكمية بتتجمع
    const sum = <T extends { qty: number }>(rows: [string, T][]) => {
      const m = new Map<string, { line: T; qty: number }>();
      for (const [k, l] of rows) {
        const cur = m.get(k);
        if (cur) cur.qty += l.qty; else m.set(k, { line: l, qty: l.qty });
      }
      return m;
    };
    const inv = sum(invLines.map((l) => [`${l.invoice.uid}:${l.product.uid}`, l]));
    const deal = sum(dealLines.map((l) => [`${l.deal.uid}:${l.product.uid}`, l]));
    return refs.map((r) => {
      if (r.kind === 'deal') {
        const g = deal.get(`${r.invoiceId}:${r.productId}`);
        if (!g) throw new NotFoundException('الصنف غير موجود في عملية البيع الخارجي');
        return { invoiceId: null, dealId: g.line.dealId, productId: g.line.productId, docQty: g.qty, qty: r.qty ?? null };
      }
      const g = inv.get(`${r.invoiceId}:${r.productId}`);
      if (!g) throw new NotFoundException('الصنف غير موجود في فاتورة الشراء، أو الفاتورة وهمية');
      return { invoiceId: g.line.invoiceId, dealId: null, productId: g.line.productId, docQty: g.qty, qty: r.qty ?? null };
    });
  }

  /**
   * إضافة أصناف: كل كمية مختارة سطر لوحده، والباقي يفضل متاح. بدون كمية = كل الباقي.
   * القفل على الاسم بيمنع إن ضغطتين في نفس اللحظة ياخدوا نفس الكمية مرتين.
   */
  async add(partnerId: number, keys: ResolvedItem[], approved: boolean) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Partner" WHERE "id" = ${partnerId} FOR UPDATE`;
      let added = 0;
      for (const k of keys) {
        const where = { partnerId, invoiceId: k.invoiceId, dealId: k.dealId, productId: k.productId };
        const rows = await tx.partnerItem.findMany({
          where, select: { id: true, qty: true, postingId: true, postedQty: true, postedAmount: true },
        });
        const { left } = splitQty(k.docQty, rows.map(splitRow));
        if (!left) {
          // اتختار كله قبل كده
          if (k.qty != null) throw new BadRequestException('لا يوجد باقٍ من هذا الصنف في المستند. حدّث الصفحة');
          continue;
        }
        if (k.qty != null && !(k.qty > 0)) throw new BadRequestException('الكمية يجب أن تكون أكبر من صفر');
        if (k.qty != null && k.qty > left + QTY_EPS) {
          throw new BadRequestException(`الكمية أكبر من المتبقي من الصنف (${Math.round(left * 100) / 100})`);
        }
        const all = k.qty == null || Math.abs(k.qty - left) <= QTY_EPS;
        await tx.partnerItem.create({ data: { ...where, qty: all ? (rows.length ? left : null) : k.qty, approved } });
        added++;
      }
      return added;
    });
  }

  async byUid(partnerId: number, uid: string) {
    const row = await this.prisma.partnerItem.findUnique({ where: { uid } });
    if (!row || row.partnerId !== partnerId) throw new NotFoundException('هذا الصنف غير محدد في التصفية');
    return row;
  }

  /** تعديل صنف مرحّل: الكمية والسعر المثبّتين ومستحقهم مع بعض، والترحيل نفسه زي ما هو. */
  updatePosted(id: number, data: { qty: number | null; rate: number | null; percent: number | null; postedQty: number; postedAmount: number }) {
    return this.prisma.partnerItem.update({ where: { id }, data });
  }

  setQty(id: number, qty: number | null) {
    return this.prisma.partnerItem.update({ where: { id }, data: { qty } });
  }

  update(id: number, data: { rate: number | null; percent: number | null; approved: boolean }) {
    return this.prisma.partnerItem.update({ where: { id }, data });
  }

  remove(id: number) {
    return this.prisma.partnerItem.delete({ where: { id } });
  }

  // ------------------------------- الترحيل -------------------------------

  postings(partnerId: number) {
    return this.prisma.partnerPosting.findMany({
      where: { partnerId },
      include: { createdBy: { select: { name: true } } },
      orderBy: [{ date: 'asc' }, { no: 'asc' }],
    });
  }

  async postingByUid(partnerId: number, uid: string) {
    const p = await this.prisma.partnerPosting.findUnique({ where: { uid } });
    if (!p || p.partnerId !== partnerId) throw new NotFoundException('الترحيل غير موجود لهذا الاسم');
    return p;
  }

  /**
   * ترحيل جديد بالأصناف دي وقيمها المثبّتة — في transaction واحدة، والشرط
   * `postingId: null` بيمنع ترحيل صنف مرتين لو اتنين داسوا في نفس اللحظة.
   */
  async createPosting(
    partnerId: number,
    data: { date: Date; note: string | null; createdById: number | null },
    items: { id: number; qty: number; price: number | null; amount: number }[],
    // تصفية الشحن: العربيات بتترحّل مع الأصناف في نفس الترحيل
    manifests: { id: number; amount: number }[] = [],
  ) {
    return this.prisma.$transaction(async (tx) => {
      const last = await tx.partnerPosting.findFirst({ where: { partnerId }, orderBy: { no: 'desc' }, select: { no: true } });
      const posting = await tx.partnerPosting.create({ data: { partnerId, no: (last?.no ?? 0) + 1, ...data } });
      for (const it of items) {
        const { count } = await tx.partnerItem.updateMany({
          where: { id: it.id, partnerId, postingId: null },
          data: { postingId: posting.id, postedQty: it.qty, postedPrice: it.price, postedAmount: it.amount },
        });
        if (!count) throw new BadRequestException('صنف في القائمة اترحّل قبل كده — حدّث الصفحة');
      }
      for (const m of manifests) {
        const { count } = await tx.partnerManifest.updateMany({
          where: { id: m.id, partnerId, postingId: null },
          data: { postingId: posting.id, postedAmount: m.amount },
        });
        if (!count) throw new BadRequestException('عربية في القائمة اترحّلت قبل كده — حدّث الصفحة');
      }
      return posting;
    });
  }

  /** حذف ترحيل: أصنافه وعربياته ترجع غير مرحّلة بقيمها الحالية. */
  async deletePosting(id: number) {
    await this.prisma.$transaction([
      this.prisma.partnerItem.updateMany({
        where: { postingId: id },
        data: { postingId: null, postedQty: null, postedPrice: null, postedAmount: null },
      }),
      this.prisma.partnerManifest.updateMany({
        where: { postingId: id },
        data: { postingId: null, postedAmount: null },
      }),
      this.prisma.partnerPosting.delete({ where: { id } }),
    ]);
  }
}
