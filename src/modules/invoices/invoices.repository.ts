import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceKind, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { paginate } from '../../common/pagination';
import { INVOICE_CHARGES_TX_TYPE, INVOICE_CONTRACTOR_FREIGHT_TYPE } from '../../common/activity';
import { assertCashCurrency, assertCashTreasury, assertLineCashTreasury } from '../../common/currency-guard';
import { CreateInvoiceDto, UpdateInvoiceDto, CommissionDto } from './dto/invoices.dto';
import { assertSaleStock } from '../../common/stock';
import { assertInvoiceDependents } from '../../common/invoice-dependents';

// قفل لكل مخزن طول الـ transaction: فاتورتين بيع على نفس المخزن في نفس اللحظة
// بيستنوا بعض، فما يبيعوش نفس الرصيد مرتين. المفتاح الأول ثابت عشان ما يتقاطعش مع أقفال تانية.
const STOCK_LOCK = 7311;
const lockWarehouse = (tx: Prisma.TransactionClient, warehouseId: number) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(${STOCK_LOCK}::int, ${warehouseId}::int)`;

// كل endpoint بيرجّع فاتورة بيستخدم الـ include ده — عشان الفاتورة اللي بتوصل
// للمحرر تبقى كاملة بنفس البيانات اللي اتسجّلت، الخزنة من ضمنها، من أي شاشة
// اتفتحت منها (القايمة أو صفحة الفاتورة).
const INVOICE_INCLUDE = { items: { orderBy: { id: 'asc' }, include: { product: true, commissionParty: { select: { uid: true, name: true } }, freightTreasury: { select: { uid: true, name: true } }, freightContractor: { select: { uid: true, name: true } }, teaTreasury: { select: { uid: true, name: true } } } }, charges: { orderBy: { id: 'asc' }, include: { chargeType: { select: { uid: true, name: true } }, manifest: { select: { uid: true, no: true } } } }, party: true, warehouse: true, treasury: { select: { uid: true, name: true } } } as const;

type Totals = { itemsTotal: number; chargesTotal: number; paid: number; discount: number };

@Injectable()
export class InvoicesRepository {
  constructor(private prisma: PrismaService) {}

  findAll(q: PaginationQueryDto, kind?: InvoiceKind, partyId?: string, includeHidden = false) {
    const where: any = {};
    if (kind) where.kind = kind;
    // المؤرشفة تختفي من القوايم والتابات — إلا لما نطلبها صراحةً (شاشة الأرشيف).
    if (!includeHidden) where.hidden = false;
    // فواتير طرف بعينه — بيستخدمها عرض «تابات فواتير العميل» بدل البحث بالاسم.
    if (partyId) where.party = { uid: partyId };
    if (q.search) where.OR = [
      { no: { contains: q.search } },
      { party: { name: { contains: q.search, mode: 'insensitive' } } },
    ];
    if (q.from || q.to) where.date = {
      gte: q.from ? new Date(q.from) : undefined,
      lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
    };
    return paginate(this.prisma.invoice, q, {
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: INVOICE_INCLUDE,
    });
  }

  findOne(id: string) {
    return this.prisma.invoice.findUnique({ where: { uid: id }, include: INVOICE_INCLUDE });
  }

  async create(dto: CreateInvoiceDto, computed: Totals & { isSale: boolean; createdById?: number }) {
    const { paid, discount, isSale, createdById } = computed;
    const date = new Date(dto.date);
    const autoNo = !dto.no?.trim();

    // لو رقمين اتولدوا في نفس اللحظة لنفس الطرف، قيد @@unique([partyId,no]) بيرمي P2002 —
    // نعيد المحاولة (nextNo هيقرأ max الجديد) لحد ما ينجح. رقم يدوي مكرر بيرمي خطأ واضح.
    const run = () => this.prisma.$transaction(async (tx) => {
      const [party, warehouse, treasury] = await Promise.all([
        tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true, currency: true } }),
        tx.warehouse.findUniqueOrThrow({ where: { uid: dto.warehouseId }, select: { id: true } }),
        dto.treasuryId
          ? tx.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { id: true, currency: true } })
          : Promise.resolve(null),
      ]);
      // معلقة = فاتورة بيع بس، والوهمية مستند من الأساس فمش بتبقى معلقة.
      const pending = isSale && !dto.fake && !!dto.pending;
      const effective = !dto.fake && !pending;
      // البيع من رصيد فعلي فقط. القفل على المخزن بيمنع فاتورتين في نفس اللحظة يبيعوا نفس الرصيد.
      if (effective && isSale) {
        await lockWarehouse(tx, warehouse.id);
        await assertSaleStock(tx, { kind: dto.kind, warehouseId: warehouse.id, items: dto.items });
      }
      const { create: itemsCreate, resolved: resolvedItems } = await this.buildItems(tx, dto.items);
      const { create: chargesCreate, names: chargeNames } = await this.buildCharges(tx, dto.charges);
      if (effective) {
        assertCashTreasury(paid, treasury);
        assertLineCashTreasury(resolvedItems, treasury);
      }
      if (effective && paid > 0 && treasury) assertCashCurrency(party.currency, treasury.currency);
      const no = dto.no?.trim() || (await this.nextNo(tx, party.id));

      // الفاتورة لا تحمل سعراً خاصاً بها: السعر يأتي من الوكيل (دورة الدولار).
      const rate: number | null = null;
      const invoice = await tx.invoice.create({
        data: {
          kind: dto.kind,
          no,
          date,
          currency: party.currency,
          exchangeRate: rate,
          partyId: party.id,
          warehouseId: warehouse.id,
          paid,
          discount,
          fake: !!dto.fake,
          pending,
          treasuryId: treasury?.id ?? null,
          note: dto.note,
          commissionAmount: null,
          commissionTo: null,
          items: { create: itemsCreate },
          charges: { create: chargesCreate },
        },
      });

      // Fake invoice = document only, and a pending one has no effect until posted:
      // no ledger/treasury movements at all.
      const txns = !effective ? [] : this.buildTxns(invoice.id, { ...computed, party, treasury, date, no, chargeNames, items: resolvedItems, exchangeRate: rate ?? 0 });
      if (txns.length) await tx.transaction.createMany({ data: txns });

      return tx.invoice.findUnique({ where: { id: invoice.id }, include: INVOICE_INCLUDE });
    });

    for (let attempt = 0; ; attempt++) {
      try { return await run(); }
      catch (e: any) {
        if (e?.code === 'P2002' && autoNo && attempt < 4) continue;
        if (e?.code === 'P2002') throw new ConflictException('رقم الفاتورة مستخدم بالفعل لهذا الطرف');
        throw e;
      }
    }
  }

  async update(id: string, dto: UpdateInvoiceDto, computed: Totals & { createdById?: number }) {
    const { paid, discount } = computed;
    const date = new Date(dto.date);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUniqueOrThrow({
        where: { uid: id },
        select: {
          id: true, kind: true, no: true, commissionAmount: true, commissionTo: true, paid: true, treasuryId: true, partyId: true,
          fake: true, pending: true, warehouseId: true, items: { select: { productId: true, qty: true, price: true } },
        },
      });
      const { id: invId, kind, no } = existing;
      const isSale = kind === InvoiceKind.SALE;
      // المعلقة بتفضل معلقة لحد الترحيل (pending: false). الفاتورة المرحّلة ما بترجعش معلقة.
      const pending = isSale && !dto.fake && existing.pending && (dto.pending ?? true);
      const effective = !dto.fake && !pending;

      // المرتجع والتصفية المرحّلة ونقلات المقاول والناولون الداخلي والبضاعة المصروفة مبنية
      // على الفاتورة: التعديل الذي يجعلها غير صحيحة ممنوع.
      const [nextParty, nextWarehouse, nextProducts] = await Promise.all([
        tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true } }),
        tx.warehouse.findUniqueOrThrow({ where: { uid: dto.warehouseId }, select: { id: true } }),
        tx.product.findMany({ where: { uid: { in: dto.items.map((it) => it.productId) } }, select: { id: true, uid: true } }),
      ]);
      const pidOf = new Map(nextProducts.map((p) => [p.uid, p.id]));
      await assertInvoiceDependents(
        tx,
        { id: invId, kind, partyId: existing.partyId, warehouseId: existing.warehouseId, effective: !existing.fake && !existing.pending, items: existing.items },
        {
          partyId: nextParty.id, warehouseId: nextWarehouse.id, effective,
          items: dto.items.filter((it) => pidOf.has(it.productId)).map((it) => ({ productId: pidOf.get(it.productId)!, qty: it.qty, price: it.price })),
        },
      );

      // عمولة الفاتورة على صاحبها بالحساب نفسه، لا بالاسم: تغيير اسمه لا يضيّعها.
      const commissionPartyId = existing.commissionAmount
        ? (await tx.transaction.findFirst({
          where: { invoiceId: invId, type: 'commission', credit: existing.commissionAmount, note: `عمولة فاتورة #${no}` },
          orderBy: { id: 'desc' },
          select: { partyId: true },
        }))?.partyId ?? null
        : null;

      // نمسح كل الحركات ونعيد بناء عمولات البنود من buildTxns، بس نحفظ عمولة الفاتورة (اللي
      // اتسجّلت من شاشة التفاصيل updateCommission) ونعيد ترحيلها بعدين — قبل كده كانت بتتمسح.
      await tx.transaction.deleteMany({ where: { invoiceId: invId } });

      const [party, warehouse, treasury] = await Promise.all([
        tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true, currency: true } }),
        tx.warehouse.findUniqueOrThrow({ where: { uid: dto.warehouseId }, select: { id: true } }),
        dto.treasuryId
          ? tx.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { id: true, currency: true } })
          : Promise.resolve(null),
      ]);
      // البيع من رصيد فعلي فقط (نفس قاعدة الإضافة)، والرصيد من غير كميات الفاتورة دي نفسها.
      if (effective && isSale) {
        await lockWarehouse(tx, warehouse.id);
        await assertSaleStock(tx, {
          kind,
          warehouseId: warehouse.id,
          items: dto.items,
          invoiceId: invId,
          previous: { warehouseId: existing.warehouseId, items: existing.items, effective: !existing.fake && !existing.pending },
        });
      }
      const { create: itemsCreate, resolved: resolvedItems } = await this.buildItems(tx, dto.items);
      const { create: chargesCreate, names: chargeNames } = await this.buildCharges(tx, dto.charges);

      // مدفوع قديم لم يتغيّر يبقى كما هو، حتى يمكن تعديل باقي الفاتورة.
      const samePaid = existing.paid === paid && existing.treasuryId === (treasury?.id ?? null) && existing.partyId === party.id;
      if (effective) {
        if (!samePaid) assertCashTreasury(paid, treasury);
        assertLineCashTreasury(resolvedItems, treasury);
      }
      if (effective && paid > 0 && treasury && !samePaid) assertCashCurrency(party.currency, treasury.currency);

      // الفاتورة لا تحمل سعراً خاصاً بها: السعر يأتي من الوكيل (دورة الدولار).
      const rate: number | null = null;
      await tx.invoice.update({
        where: { id: invId },
        data: {
          date,
          currency: party.currency,
          exchangeRate: rate,
          partyId: party.id,
          warehouseId: warehouse.id,
          paid,
          discount,
          fake: !!dto.fake,
          pending,
          treasuryId: treasury?.id ?? null,
          note: dto.note ?? null,
          // متتصفّرش العمولة — بتفضل زي ما هي (بتتظبط من updateCommission بس).
          items: { deleteMany: {}, create: itemsCreate },
          charges: { deleteMany: {}, create: chargesCreate },
        },
      });

      const txns = !effective ? [] : this.buildTxns(invId, { ...computed, party, treasury, date, no, isSale, chargeNames, items: resolvedItems, exchangeRate: rate ?? 0 });
      if (txns.length) await tx.transaction.createMany({ data: txns });

      // إعادة ترحيل عمولة الفاتورة المحفوظة (لو موجودة) — لأن deleteMany مسحت صفها فوق.
      if (effective && existing.commissionAmount && existing.commissionAmount > 0 && existing.commissionTo) {
        const cp = commissionPartyId
          ? { id: commissionPartyId }
          : await tx.party.findFirst({ where: { name: existing.commissionTo }, select: { id: true } });
        if (cp) {
          await tx.transaction.create({
            data: { date, type: 'commission', partyId: cp.id, credit: existing.commissionAmount, note: `عمولة فاتورة #${no}`, invoiceId: invId },
          });
        }
      }

      return tx.invoice.findUnique({ where: { id: invId }, include: INVOICE_INCLUDE });
    });
  }

  async updateCommission(uid: string, dto: CommissionDto) {
    const inv = await this.prisma.invoice.findUniqueOrThrow({ where: { uid }, select: { id: true, date: true, no: true } });
    return this.prisma.$transaction(async (tx) => {
      await tx.transaction.deleteMany({ where: { invoiceId: inv.id, type: 'commission' } });
      if (dto.commissionAmount && dto.commissionAmount > 0 && dto.commissionPartyId) {
        const cp = await tx.party.findUniqueOrThrow({ where: { uid: dto.commissionPartyId }, select: { id: true, name: true } });
        await tx.transaction.create({
          data: { date: inv.date, type: 'commission', partyId: cp.id, credit: dto.commissionAmount, note: `عمولة فاتورة #${inv.no}`, invoiceId: inv.id },
        });
        await tx.invoice.update({ where: { id: inv.id }, data: { commissionAmount: dto.commissionAmount, commissionTo: cp.name } });
      } else {
        await tx.invoice.update({ where: { id: inv.id }, data: { commissionAmount: null, commissionTo: null } });
      }
    });
  }

  // بيانات "شكل الشيت" للفاتورة: الحساب القديم قبلها، والسدادات اللي بعدها لحد الفاتورة
  // اللي تليها لنفس الطرف، والباقي عليه — بنفس ترتيب كشف الحساب (date ثم createdAt).
  async sheet(uid: string) {
    const inv = await this.prisma.invoice.findUnique({
      where: { uid },
      select: {
        id: true, no: true, date: true, kind: true, createdAt: true, currency: true,
        party: {
          select: {
            id: true, opening: true,
            linkedParty: { select: { id: true, opening: true } },
            linkedFrom: { select: { id: true, opening: true } },
          },
        },
      },
    });
    if (!inv) return null;

    // الطرف المرتبط (عميل/مورد بكشف واحد) بيتحسب مع الطرف زي كشف الحساب بالظبط.
    const partner = inv.party.linkedParty ?? inv.party.linkedFrom ?? null;
    const partyIds = partner ? [inv.party.id, partner.id] : [inv.party.id];
    const opening = (inv.party.opening || 0) + (partner?.opening || 0);

    const txns = await this.prisma.transaction.findMany({
      where: { partyId: { in: partyIds } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      select: { uid: true, date: true, type: true, note: true, clientNote: true, debit: true, credit: true, cashIn: true, cashOut: true, invoiceId: true },
    });

    // نقطة البداية = أول حركة للفاتورة دي. الفاتورة الوهمية مالهاش حركات، فبنرجع لأول
    // حركة بتاريخ أحدث من تاريخها.
    let start = txns.findIndex((t) => t.invoiceId === inv.id);
    if (start < 0) {
      start = txns.findIndex((t) => t.date > inv.date);
      if (start < 0) start = txns.length;
    }

    // نقطة النهاية = أول حركة للفاتورة اللي بعدها لنفس الطرف (أو آخر الكشف).
    const nextInv = await this.prisma.invoice.findFirst({
      where: {
        partyId: { in: partyIds },
        OR: [{ date: { gt: inv.date } }, { date: inv.date, createdAt: { gt: inv.createdAt } }],
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, no: true, date: true },
    });
    let end = txns.length;
    if (nextInv) {
      // الفاتورة اللي بعدها وهمية؟ مالهاش حركات — فبنقفل الفترة عند تاريخها.
      let i = txns.findIndex((t, idx) => idx > start && t.invoiceId === nextInv.id);
      if (i < 0) i = txns.findIndex((t, idx) => idx > start && t.date >= nextInv.date);
      if (i >= 0) end = i;
    }

    let previousBalance = opening;
    for (let i = 0; i < start; i++) previousBalance += (txns[i].debit || 0) - (txns[i].credit || 0);

    let remaining = previousBalance;
    for (let i = start; i < end; i++) remaining += (txns[i].debit || 0) - (txns[i].credit || 0);

    const isSale = inv.kind === InvoiceKind.SALE;
    const win = txns.slice(start, end);

    // السدادات = استلامات نقدية بس (فلوس عدّت فعلاً من/إلى خزنة). المرتجعات والخصومات
    // والمصاريف بتفضل في كشف الحساب بره الفاتورة — زي الشيت بالظبط.
    const payments = win
      .filter((t) => ((isSale ? t.credit : t.debit) || 0) > 0 && ((t.cashIn || 0) > 0 || (t.cashOut || 0) > 0))
      .map((t) => ({
        id: t.uid,
        date: t.date,
        type: t.type,
        note: t.note ?? null,
        clientNote: t.clientNote ?? null,
        amount: (isSale ? t.credit : t.debit) || 0,
      }));
    const paymentsTotal = payments.reduce((s, p) => s + p.amount, 0);

    // نقل نقدية = رسوم نقل النقدية اللي بتتسجّل مع التحصيل (بتزوّد المستحق على الطرف).
    const cashTransfer = win
      .filter((t) => t.type === 'رسوم نقل')
      .reduce((s, t) => s + ((isSale ? t.debit : t.credit) || 0), 0);

    // مصاريف الفترة = المصاريف المتسجّلة على الطرف بره الفاتورة، من الفاتورة دي لحد
    // اللي بعدها — نفس نافذة السدادات. بتتعرض كإجمالي واحد في ورقة الفاتورة.
    const expensesTotal = win
      .filter((t) => t.type.startsWith('مصروف'))
      .reduce((s, t) => s + ((isSale ? t.debit : t.credit) || 0), 0);

    return {
      previousBalance,
      remaining,
      cashTransfer,
      expensesTotal,
      payments,
      paymentsTotal,
      nextInvoiceNo: nextInv?.no ?? null,
      currency: inv.currency,
    };
  }

  // نفس أرقام الشيت بس بصياغة العميل — مقصورة على طرفه (أو الطرف المربوط بيه)، ومن غير
  // أي بيانات داخلية (مخزن، عمولات، بيان التحصيل الداخلي).
  async clientInvoice(partyUid: string, invoiceUid: string) {
    const party = await this.prisma.party.findUnique({
      where: { uid: partyUid },
      select: { id: true, linkedPartyId: true, linkedFrom: { select: { id: true } } },
    });
    if (!party) return null;
    const allowed = new Set<number>([party.id]);
    if (party.linkedPartyId) allowed.add(party.linkedPartyId);
    if (party.linkedFrom) allowed.add(party.linkedFrom.id);

    const inv = await this.prisma.invoice.findUnique({
      where: { uid: invoiceUid },
      select: {
        partyId: true, date: true, discount: true, fake: true, pending: true, currency: true,
        items: { select: { qty: true, price: true, product: { select: { name: true } } } },
        charges: { orderBy: { id: 'asc' }, select: { qty: true, price: true, chargeType: { select: { name: true } } } },
      },
    });
    // الفاتورة الوهمية مالهاش حركات — العميل مايشوفهاش أصلاً في كشفه.
    if (!inv || inv.fake || inv.pending || !allowed.has(inv.partyId)) return null;

    const s = await this.sheet(invoiceUid);
    if (!s) return null;

    const discount = inv.discount || 0;
    const chargesTotal = inv.charges.reduce((sum, c) => sum + c.qty * c.price, 0);
    // صافي الفاتورة = الأصناف + بنود الشحن − الخصم
    const itemsTotal = inv.items.reduce((sum, it) => sum + it.qty * it.price, 0) + chargesTotal - discount;
    return {
      date: inv.date,
      currency: inv.currency,
      items: inv.items.map((it) => ({ name: it.product.name, qty: it.qty, price: it.price })),
      charges: inv.charges.map((c) => ({ name: c.chargeType.name, qty: c.qty, price: c.price })),
      chargesTotal,
      itemsTotal,
      discount,
      previousBalance: s.previousBalance,
      cashTransfer: s.cashTransfer,
      expensesTotal: s.expensesTotal,
      payments: s.payments.map((p) => ({ id: p.id, date: p.date, amount: p.amount, note: p.clientNote || 'استلام نقدية' })),
      paymentsTotal: s.paymentsTotal,
      remaining: s.remaining,
    };
  }

  /** الأطراف اللي حساب العميل ده مسموح له يشوفها (هو + المرتبط بيه في كشف واحد). */
  private async allowedPartyIds(partyUid: string): Promise<number[] | null> {
    const party = await this.prisma.party.findUnique({
      where: { uid: partyUid },
      select: { id: true, linkedPartyId: true, linkedFrom: { select: { id: true } } },
    });
    if (!party) return null;
    const ids = new Set<number>([party.id]);
    if (party.linkedPartyId) ids.add(party.linkedPartyId);
    if (party.linkedFrom) ids.add(party.linkedFrom.id);
    return [...ids];
  }

  /** فواتير العميل نفسه — أقدم أولاً عشان ترتيب التابات في البوابة. الوهمية مستبعدة. */
  async clientInvoiceList(partyUid: string) {
    const ids = await this.allowedPartyIds(partyUid);
    if (!ids) return [];
    return this.prisma.invoice.findMany({
      // المؤرشفة مابتظهرش للعميل زي ما مابتظهرش في السيستم الداخلي.
      where: { partyId: { in: ids }, fake: false, pending: false, hidden: false },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
      select: { uid: true, no: true, date: true, currency: true },
    });
  }

  /** تأكيد إن الفاتورة دي فعلاً بتاعة العميل الداخل — قبل ما نرجّع أي تفاصيل. */
  async invoiceBelongsToClient(partyUid: string, invoiceUid: string) {
    const ids = await this.allowedPartyIds(partyUid);
    if (!ids) return false;
    const inv = await this.prisma.invoice.findUnique({
      where: { uid: invoiceUid },
      select: { partyId: true, fake: true, pending: true },
    });
    return !!inv && !inv.fake && !inv.pending && ids.includes(inv.partyId);
  }

  setHidden(uid: string, hidden: boolean) {
    return this.prisma.invoice.update({ where: { uid }, data: { hidden }, select: { uid: true, no: true, hidden: true } });
  }

  findByUid(id: string) {
    return this.prisma.invoice.findUnique({ where: { uid: id }, select: { id: true } });
  }

  /** حذف الفاتورة ممنوع لو عليها مرتجع أو صنف مرحّل في التصفية أو بضاعة شراء اتصرفت. */
  async assertRemovable(id: number) {
    const inv = await this.prisma.invoice.findUniqueOrThrow({
      where: { id },
      select: { id: true, kind: true, partyId: true, warehouseId: true, fake: true, pending: true, items: { select: { productId: true, qty: true, price: true } } },
    });
    await this.prisma.$transaction((tx) => assertInvoiceDependents(
      tx,
      { id: inv.id, kind: inv.kind, partyId: inv.partyId, warehouseId: inv.warehouseId, effective: !inv.fake && !inv.pending, items: inv.items },
      null,
    ));
  }

  partyIdOf(uid: string) {
    return this.prisma.invoice.findUnique({ where: { uid }, select: { id: true, partyId: true } });
  }

  countRelatedTransactions(id: number) {
    return this.prisma.transaction.count({ where: { invoiceId: id } });
  }

  async productIdsOf(uid: string): Promise<number[]> {
    const items = await this.prisma.invoiceItem.findMany({ where: { invoice: { uid } }, select: { productId: true } });
    return [...new Set(items.map((i) => i.productId))];
  }

  /**
   * سعر الشراء والبيع اللي بيتحط تلقائياً في سطر الفاتورة الجاية = سعر الصنف في آخر فاتورة
   * شراء/بيع بالجنيه. بيتحدّث بعد أي إضافة أو تعديل أو حذف؛ لو مفيش فاتورة السعر زي ما هو.
   */
  async syncLastPrices(productIds: number[]) {
    for (const productId of productIds) {
      const last = (kind: InvoiceKind) => this.prisma.invoiceItem.findFirst({
        where: { productId, price: { gt: 0 }, invoice: { kind, fake: false, pending: false, currency: 'EGP' } },
        orderBy: [{ invoice: { date: 'desc' } }, { invoiceId: 'desc' }, { id: 'desc' }],
        select: { price: true },
      });
      const [buy, sell] = await Promise.all([last(InvoiceKind.PURCHASE), last(InvoiceKind.SALE)]);
      const data = { ...(buy ? { purchasePrice: buy.price } : {}), ...(sell ? { salePrice: sell.price } : {}) };
      if (Object.keys(data).length) await this.prisma.product.update({ where: { id: productId }, data });
    }
  }

  remove(id: string) {
    return this.prisma.invoice.delete({ where: { uid: id } });
  }

  async nextNo(tx: Prisma.TransactionClient, partyId: number): Promise<string> {
    const rows = await tx.invoice.findMany({ where: { partyId }, select: { no: true } });
    const max = rows.reduce((mx, r) => {
      const n = parseInt(r.no, 10);
      return Number.isFinite(n) && n > mx ? n : mx;
    }, 0);
    return String(max + 1);
  }

  async peekNextNo(partyUid: string): Promise<{ no: string }> {
    const party = await this.prisma.party.findUnique({ where: { uid: partyUid }, select: { id: true } });
    if (!party) return { no: '1' };
    const rows = await this.prisma.invoice.findMany({ where: { partyId: party.id }, select: { no: true } });
    const max = rows.reduce((mx, r) => {
      const n = parseInt(r.no, 10);
      return Number.isFinite(n) && n > mx ? n : mx;
    }, 0);
    return { no: String(max + 1) };
  }

  // Resolve invoice items: map product/commission-party uids to ids, compute each item's
  // commission (عدد × سعر), and return both the Prisma create payload and a light "resolved"
  // list (freight/tea/commission/recipient) used to build the linked money movements.
  private async buildItems(tx: Prisma.TransactionClient, items: CreateInvoiceDto['items']) {
    const productUids = items.map((it) => it.productId);
    const commUids = [...new Set(items.map((it) => it.commissionPartyId).filter(Boolean) as string[])];
    const trUids = [...new Set(items.flatMap((it) => [it.freightTreasuryId, it.teaTreasuryId]).filter(Boolean) as string[])];
    const contractorUids = [...new Set(items.map((it) => it.freightContractorId).filter(Boolean) as string[])];
    const contractors = contractorUids.length
      ? await tx.party.findMany({ where: { uid: { in: contractorUids }, role: 'CONTRACTOR' }, select: { id: true, uid: true } })
      : [];
    const kById = new Map(contractors.map((p) => [p.uid, p.id]));
    const [products, commParties, treasuries] = await Promise.all([
      tx.product.findMany({ where: { uid: { in: productUids } }, select: { id: true, uid: true } }),
      commUids.length
        ? tx.party.findMany({ where: { uid: { in: commUids } }, select: { id: true, uid: true } })
        : Promise.resolve([] as { id: number; uid: string }[]),
      trUids.length
        ? tx.treasuryAccount.findMany({ where: { uid: { in: trUids } }, select: { id: true, uid: true } })
        : Promise.resolve([] as { id: number; uid: string }[]),
    ]);
    const pById = new Map(products.map((p) => [p.uid, p.id]));
    const cById = new Map(commParties.map((p) => [p.uid, p.id]));
    const tById = new Map(treasuries.map((t) => [t.uid, t.id]));

    const create: Prisma.InvoiceItemCreateWithoutInvoiceInput[] = [];
    const resolved: {
      freight: number; tea: number; commission: number; commissionPartyId: number | null;
      freightTreasuryId: number | null; freightNote: string | null; teaTreasuryId: number | null; teaNote: string | null;
      freightContractorId: number | null; freightPaid: number;
    }[] = [];
    for (const it of items) {
      const freightContractorId = it.freightContractorId ? (kById.get(it.freightContractorId) ?? null) : null;
      if (it.freightContractorId && !freightContractorId) throw new BadRequestException('المقاول غير موجود');
      // المدفوع للمقاول الآن لا يزيد عن ناولون الصنف.
      const freightPaid = freightContractorId ? Math.min(Math.max(it.freightPaid ?? 0, 0), it.freight ?? 0) : 0;
      const commQty = it.commissionQty ?? 0;
      const commPrice = it.commissionPrice ?? 0;
      const commission = commQty * commPrice;
      const commissionPartyId = it.commissionPartyId ? (cById.get(it.commissionPartyId) ?? null) : null;
      const freight = it.freight ?? 0;
      const tea = it.tea ?? 0;
      const freightTreasuryId = it.freightTreasuryId ? (tById.get(it.freightTreasuryId) ?? null) : null;
      const teaTreasuryId = it.teaTreasuryId ? (tById.get(it.teaTreasuryId) ?? null) : null;
      const freightNote = it.freightNote?.trim() || null;
      const teaNote = it.teaNote?.trim() || null;
      create.push({
        product: { connect: { id: pById.get(it.productId)! } },
        qty: it.qty, price: it.price,
        freight, tea, commission, commissionQty: commQty, commissionPrice: commPrice,
        freightNote, teaNote,
        ...(commissionPartyId ? { commissionParty: { connect: { id: commissionPartyId } } } : {}),
        ...(freightTreasuryId ? { freightTreasury: { connect: { id: freightTreasuryId } } } : {}),
        ...(freightContractorId ? { freightContractor: { connect: { id: freightContractorId } } } : {}),
        freightPaid,
        ...(teaTreasuryId ? { teaTreasury: { connect: { id: teaTreasuryId } } } : {}),
      });
      resolved.push({ freight, tea, commission, commissionPartyId, freightTreasuryId, freightNote, teaTreasuryId, teaNote, freightContractorId, freightPaid });
    }
    return { create, resolved };
  }

  // بنود الشحن: uid البند والعربية → ids. الأسماء بترجع عشان بيان رجل الشحن في كشف الحساب.
  private async buildCharges(tx: Prisma.TransactionClient, charges: CreateInvoiceDto['charges']) {
    const list = (charges ?? []).filter((c) => c.chargeTypeId && (c.qty ?? 1) * c.price !== 0);
    if (!list.length) return { create: [] as Prisma.InvoiceChargeCreateWithoutInvoiceInput[], names: [] as string[] };
    const typeUids = [...new Set(list.map((c) => c.chargeTypeId))];
    const manUids = [...new Set(list.map((c) => c.manifestId).filter(Boolean) as string[])];
    const [types, manifests] = await Promise.all([
      tx.chargeType.findMany({ where: { uid: { in: typeUids } }, select: { id: true, uid: true, name: true } }),
      manUids.length
        ? tx.manifest.findMany({ where: { uid: { in: manUids } }, select: { id: true, uid: true } })
        : Promise.resolve([] as { id: number; uid: string }[]),
    ]);
    const tByUid = new Map(types.map((t) => [t.uid, t]));
    const mByUid = new Map(manifests.map((m) => [m.uid, m.id]));
    const create: Prisma.InvoiceChargeCreateWithoutInvoiceInput[] = [];
    const names: string[] = [];
    for (const c of list) {
      const t = tByUid.get(c.chargeTypeId);
      if (!t) throw new NotFoundException('بند الشحن غير موجود');
      const manifestId = c.manifestId ? mByUid.get(c.manifestId) : undefined;
      create.push({
        chargeType: { connect: { id: t.id } },
        qty: c.qty ?? 1,
        price: c.price,
        note: c.note?.trim() || null,
        ...(manifestId ? { manifest: { connect: { id: manifestId } } } : {}),
      });
      if (!names.includes(t.name)) names.push(t.name);
    }
    return { create, names };
  }

  private buildTxns(
    invoiceId: number,
    p: Totals & {
      party: { id: number }; treasury: { id: number } | null;
      date: Date; no: string; isSale: boolean; chargeNames: string[];
      items: {
        freight: number; tea: number; commission: number; commissionPartyId: number | null;
        freightTreasuryId: number | null; freightNote: string | null; teaTreasuryId: number | null; teaNote: string | null;
        freightContractorId?: number | null; freightPaid?: number;
      }[];
      createdById?: number; exchangeRate?: number;
    },
  ): Prisma.TransactionCreateManyInput[] {
    const { party, treasury, date, no, itemsTotal, chargesTotal, paid, discount, isSale, chargeNames, items, createdById, exchangeRate } = p;
    // الطرف عليه/له إجمالي الفاتورة ناقص الخصم، على رجلين بنشاطين: الأصناف (تجارة)
    // وبنود الشحن (شحن). الخصم بيتخصم من الأصناف الأول، والباقي منه من البنود.
    const disc = discount || 0;
    const tradeDisc = Math.min(disc, itemsTotal);
    const tradeNet = itemsTotal - tradeDisc;
    const shipNet = chargesTotal - (disc - tradeDisc);
    const discNote = disc > 0 ? ` (بعد خصم ${disc})` : '';
    const txns: Prisma.TransactionCreateManyInput[] = [];
    // نختم سعر صرف الفاتورة على معاملة الطرف الرئيسية (فاتورة بيع/شراء) عشان متوسط سعر
    // صرف الطرف الدولاري يتحسب صح في الميزان وكشف الحساب. صفر لو الطرف بالمصري.
    const usd = exchangeRate && exchangeRate > 0 ? { exchangeRate } : {};
    // رجل الأصناف بتتكتب دايماً إلا لو الفاتورة بنود شحن بس — عشان أي فاتورة
    // قديمة من غير بنود تفضل حركتها زي ما هي بالظبط.
    const writeTrade = tradeNet !== 0 || chargesTotal === 0;
    const writeShip = chargesTotal !== 0;
    const shipNote = `بنود شحن فاتورة ${isSale ? 'بيع' : 'شراء'} #${no}${chargeNames.length ? ` (${chargeNames.join('، ')})` : ''}`;
    if (isSale) {
      if (writeTrade) txns.push({ date, type: 'فاتورة بيع', partyId: party.id, debit: tradeNet, note: `فاتورة بيع #${no}${discNote}`, invoiceId, activity: 'TRADE', ...usd });
      if (writeShip) txns.push({ date, type: INVOICE_CHARGES_TX_TYPE, partyId: party.id, debit: shipNet, note: shipNote, invoiceId, activity: 'SHIPPING', ...usd });
      if (paid > 0) txns.push({ date, type: 'تحصيل', partyId: party.id, treasuryId: treasury?.id ?? null, credit: paid, cashIn: paid, note: `محصّل مع فاتورة #${no}`, invoiceId });
    } else {
      if (writeTrade) txns.push({ date, type: 'فاتورة شراء', partyId: party.id, credit: tradeNet, note: `فاتورة شراء #${no}${discNote}`, invoiceId, activity: 'TRADE', ...usd });
      if (writeShip) txns.push({ date, type: INVOICE_CHARGES_TX_TYPE, partyId: party.id, credit: shipNet, note: shipNote, invoiceId, activity: 'SHIPPING', ...usd });
      if (paid > 0) txns.push({ date, type: 'دفعة لمورد', partyId: party.id, treasuryId: treasury?.id ?? null, debit: paid, cashOut: paid, note: `مدفوع مع فاتورة #${no}`, invoiceId });
    }
    // ناولون/شاي كل واحد بيتدفع نقدًا من خزينته المختارة (fallback خزينة الفاتورة) وببيانه الخاص،
    // ويُضاف لصافي تكلفة الصنف عبر freight/tea.
    for (const it of items) {
      const fTr = it.freightTreasuryId ?? treasury?.id ?? null;
      if ((it.freight || 0) > 0 && it.freightContractorId) {
        // على مقاول: الناولون له على حسابه بدون خزنة، والمدفوع الآن يخرج من الخزنة ويقلّل اللي له.
        const note = it.freightNote || `ناولون داخلي فاتورة #${no}`;
        txns.push({ date, type: INVOICE_CONTRACTOR_FREIGHT_TYPE, partyId: it.freightContractorId, credit: it.freight, note, invoiceId });
        if ((it.freightPaid || 0) > 0 && fTr) {
          txns.push({ date, type: 'سداد مقاول', partyId: it.freightContractorId, treasuryId: fTr, debit: it.freightPaid!, cashOut: it.freightPaid!, note: `مدفوع مع فاتورة #${no}`, invoiceId });
        }
      } else if ((it.freight || 0) > 0 && fTr) {
        // ناولون الفاتورة = ناولون داخلي (بيتجمّع تحت مصاريف خارجية في التقرير)
        txns.push({ date, type: 'ناولون', treasuryId: fTr, cashOut: it.freight, note: it.freightNote || `ناولون داخلي فاتورة #${no}`, invoiceId });
      }
      const tTr = it.teaTreasuryId ?? treasury?.id ?? null;
      if ((it.tea || 0) > 0 && tTr) {
        txns.push({ date, type: 'شاي', treasuryId: tTr, cashOut: it.tea, note: it.teaNote || `شاي فاتورة #${no}`, invoiceId });
      }
    }
    // عمولة كل بند: تترحّل تلقائيًا لحساب صاحبها (دائن — مستحقة له).
    for (const it of items) {
      if ((it.commission || 0) > 0 && it.commissionPartyId) {
        txns.push({ date, type: 'commission', partyId: it.commissionPartyId, credit: it.commission, note: `عمولة فاتورة #${no}`, invoiceId });
      }
    }
    // Attribute every generated movement to the user, and stamp the USD exchange rate
    // (0 for EGP invoices) so the party's average rate can be weighted later.
    return txns.map((t) => ({ ...t, ...(createdById ? { createdById } : {}), ...(exchangeRate ? { exchangeRate } : {}) }));
  }

  // ---- تابات العربيات جوّه الفاتورة ----

  /** الفاتورة + طرفها + بنودها + عربياتها مرتّبة بالتاريخ — مصدر تابات العربيات. */
  invoiceWithManifests(uid: string) {
    return this.prisma.invoice.findUnique({
      where: { uid },
      select: {
        id: true, uid: true, no: true, date: true, currency: true, partyId: true,
        items: { select: { qty: true, price: true, product: { select: { name: true } } } },
        manifests: {
          orderBy: [{ date: 'asc' }, { id: 'asc' }],
          select: {
            // بيانات الكشف بالكامل — التاب بيرسم نفس شكل كشف العربية المطبوع بالظبط.
            id: true, uid: true, no: true, date: true, clientName: true,
            vehicleNo: true, vehicleLabel: true, trailerNo: true,
            driverName: true, driverNID: true, driverPhone: true,
            note: true, closedAt: true, closedBy: true,
            items: { select: { uid: true, name: true, qty: true } },
            // وصلت ولا لسه في الطريق — منها لون التاب والكشف
            driverTrips: { select: { arrivalDate: true } },
          },
        },
      },
    });
  }

  /**
   * مصاريف مرشّحة للفاتورة: أي حركة مصروف متثبّتة على عربية من عربيات الفاتورة، أو
   * مصروف مربوط بالفاتورة/بطرفها لسه مش متثبّت على عربية تانية. الفرز بالتاريخ عشان
   * توزيعها على النوافذ الزمنية يبقى ترتيبه صح.
   */
  manifestExpenseCandidates(invoiceId: number, partyId: number, manifestIds: number[]) {
    return this.prisma.transaction.findMany({
      where: {
        type: { startsWith: 'مصروف' },
        OR: [
          ...(manifestIds.length ? [{ manifestId: { in: manifestIds } }] : []),
          { manifestId: null, OR: [{ invoiceId }, { partyId }] },
        ],
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      select: {
        uid: true, date: true, type: true, note: true, manifestId: true,
        debit: true, cashOut: true, expAmt: true,
        category: { select: { uid: true, name: true } },
        treasury: { select: { uid: true, name: true } },
      },
    });
  }

  manifestForTab(uid: string) {
    return this.prisma.manifest.findUnique({
      where: { uid },
      select: { id: true, uid: true, no: true, closedAt: true, closedBy: true, invoiceId: true },
    });
  }

  setManifestClosed(id: number, closedAt: Date | null, closedBy: string | null) {
    return this.prisma.manifest.update({ where: { id }, data: { closedAt, closedBy } });
  }
}
