import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceKind } from '@prisma/client'; // used by create()
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateInvoiceDto, UpdateInvoiceDto, CommissionDto } from './dto/invoices.dto';
import { InvoicesRepository } from './invoices.repository';
import { BalancesService } from '../balances/balances.service';
import { PrismaService } from '../../prisma/prisma.service';
import { propagateDocParty } from '../../common/manifest-trip-sync';
import { syncDocCosts, syncManifestCosts } from '../../common/manifest-costs';
import { recomputePercentDiscounts } from '../../common/discount-recompute';

/** نفس بيانات الفاتورة؟ — بنطبّع الفاضي والصفر والتاريخ عشان شكل الإرسال ما يفرقش. */
function sameContent(a: UpdateInvoiceDto, b: UpdateInvoiceDto) {
  const num = (v: number | undefined | null) => Number(v) || 0;
  const str = (v: string | undefined | null) => (v ?? '').trim();
  const day = (v: string) => new Date(v).toISOString().slice(0, 10);
  const norm = (d: UpdateInvoiceDto) => JSON.stringify({
    date: day(d.date),
    partyId: d.partyId,
    warehouseId: d.warehouseId,
    paid: num(d.paid),
    discount: num(d.discount),
    // الخزنة بتفرق بس لو فيه مبلغ مدفوع
    treasuryId: num(d.paid) > 0 ? str(d.treasuryId) : '',
    note: str(d.note),
    items: d.items.map((it) => ({
      p: it.productId, q: num(it.qty), pr: num(it.price),
      f: num(it.freight), ft: num(it.freight) > 0 ? str(it.freightTreasuryId) : '', fn: num(it.freight) > 0 ? str(it.freightNote) : '',
      fc: num(it.freight) > 0 ? str(it.freightContractorId) : '', fp: num(it.freight) > 0 ? num(it.freightPaid) : 0,
      t: num(it.tea), tt: num(it.tea) > 0 ? str(it.teaTreasuryId) : '', tn: num(it.tea) > 0 ? str(it.teaNote) : '',
      cq: num(it.commissionQty), cp: num(it.commissionPrice),
      cpp: num(it.commissionQty) * num(it.commissionPrice) > 0 ? str(it.commissionPartyId) : '',
    })),
    charges: (d.charges ?? []).map((c) => ({
      c: c.chargeTypeId, q: c.qty ?? 1, pr: num(c.price), n: str(c.note), m: str(c.manifestId),
    })),
  });
  return norm(a) === norm(b);
}

@Injectable()
export class InvoicesService {
  constructor(private repo: InvoicesRepository, private balances: BalancesService, private prisma: PrismaService) {}

  async findAll(q: PaginationQueryDto, kind?: InvoiceKind, partyId?: string, includeHidden = false) {
    const result = await this.repo.findAll(q, kind, partyId, includeHidden);
    // فاتورة دولار تُفتح من القائمة مباشرة، فلازم تحمل سعرها من دورة الدولار.
    if (!result.data.some((inv: any) => inv.currency === 'USD')) return result;
    const { byInvoice } = await this.balances.usdFifo();
    return {
      ...result,
      data: result.data.map((inv: any) =>
        inv.currency === 'USD' ? { ...inv, fifo: byInvoice.get(inv.id) ?? { usd: 0, egp: 0, pricedUsd: 0, unpricedUsd: 0, rate: 0 } } : inv,
      ),
    };
  }

  /** أرشفة/استعادة فاتورة — إخفاء من القوايم بس، الحركات والأرقام ما بتتلمسش. */
  async setArchived(uid: string, archived: boolean) {
    const inv = await this.repo.findByUid(uid);
    if (!inv) throw new NotFoundException("Invoice not found");
    return this.repo.setHidden(uid, archived);
  }

  async findOne(id: string) {
    const inv = await this.repo.findOne(id);
    if (!inv) throw new NotFoundException('Invoice not found');
    // فاتورة دولار: تسعيرها بالجنيه من دورة الدولار (FIFO على دفعات الوكيل).
    if (inv.currency === 'USD') {
      const f = (await this.balances.usdFifo()).byInvoice.get(inv.id);
      return { ...inv, fifo: f ?? { usd: 0, egp: 0, pricedUsd: 0, unpricedUsd: 0, rate: 0 } };
    }
    return inv;
  }

  // الأرقام اللي بتكمّل شكل الشيت: حساب قديم + سدادات + الباقي عليه
  async sheet(id: string) {
    const data = await this.repo.sheet(id);
    if (!data) throw new NotFoundException('Invoice not found');
    return data;
  }

  /**
   * تابات العربيات جوّه الفاتورة — تاب لكل عربية، فيه أصنافها ومصاريفها.
   *
   * توزيع المصاريف على التابات (القاعدة اللي اتفقنا عليها): كل عربية بتاخد المصاريف
   * اللي اتضافت **من تاريخ العربية اللي قبلها** لحد تاريخها هي؛ وأول عربية بتاخد من
   * تاريخ الفاتورة. آخر عربية تابها مفتوح — بياخد أي مصروف بعد كده **لحد ما يتقفل**،
   * وبعد القفل المصاريف الجديدة بتستنى العربية اللي بعدها.
   *
   * المصروف اللي اتضاف من جوّه التاب بيتثبّت عليه (manifestId) فبيفضل فيه مهما اتغيّر
   * تاريخه — التثبيت بيغلب النافذة الزمنية.
   */
  async manifestTabs(id: string) {
    const inv = await this.repo.invoiceWithManifests(id);
    if (!inv) throw new NotFoundException('Invoice not found');

    const manifests = inv.manifests;
    const expenses = manifests.length || inv.partyId
      ? await this.repo.manifestExpenseCandidates(inv.id, inv.partyId, manifests.map((m) => m.id))
      : [];

    // سعر الصنف من بند الفاتورة اللي بنفس الاسم — كشف العربية بيسجّل اسم وعدد بس.
    const priceByName = new Map<string, number>();
    for (const it of inv.items) {
      const name = it.product?.name?.trim();
      if (name && !priceByName.has(name)) priceByName.set(name, it.price);
    }

    const amountOf = (e: { debit: number; cashOut: number; expAmt: number }) =>
      e.cashOut || e.debit || e.expAmt || 0;

    const tabs = manifests.map((m, i) => {
      // النافذة: من تاريخ العربية اللي قبلها (أو تاريخ الفاتورة لأول واحدة) لحد
      // تاريخ العربية دي — إلا آخر عربية، تابها مفتوح لحد ما يتقفل.
      const from = i === 0 ? inv.date : manifests[i - 1].date;
      const isLast = i === manifests.length - 1;
      const to = m.closedAt ?? (isLast ? null : m.date);

      const rows = expenses.filter((e) => {
        if (e.manifestId != null) return e.manifestId === m.id; // متثبّت: بيغلب النافذة
        if (e.date < from) return false;
        return to === null || e.date <= to;
      });

      const items = m.items.map((it) => {
        const price = priceByName.get(it.name.trim()) ?? null;
        return { id: it.uid, name: it.name, qty: it.qty, price, total: price === null ? null : it.qty * price };
      });

      // نفس قاعدة قايمة الكشوفات: مفيش رحلات = مش متحدّد؛ فيه رحلة وصلت = وصلت؛
      // غير كده لسه في الطريق.
      const status: 'arrived' | 'pending' | 'none' = m.driverTrips.length === 0
        ? 'none'
        : m.driverTrips.some((t) => t.arrivalDate != null) ? 'arrived' : 'pending';

      return {
        id: m.uid,
        no: m.no,
        date: m.date,
        clientName: m.clientName,
        vehicleNo: m.vehicleNo,
        vehicleLabel: m.vehicleLabel,
        trailerNo: m.trailerNo,
        driverName: m.driverName,
        driverNID: m.driverNID,
        driverPhone: m.driverPhone,
        status,
        note: m.note,
        closedAt: m.closedAt,
        closedBy: m.closedBy,
        from,
        to,
        items,
        itemsTotal: items.reduce((s, it) => s + (it.total ?? 0), 0),
        expenses: rows.map((e) => ({
          id: e.uid,
          date: e.date,
          type: e.type,
          note: e.note,
          category: e.category?.name ?? null,
          treasury: e.treasury?.name ?? null,
          amount: amountOf(e),
          pinned: e.manifestId != null,
        })),
        expensesTotal: rows.reduce((s, e) => s + amountOf(e), 0),
      };
    });

    return { currency: inv.currency, invoiceNo: inv.no, tabs };
  }

  /** قفل/فتح تاب العربية — بعد القفل ما بياخدش مصاريف جديدة بالتاريخ. */
  async setManifestTabClosed(uid: string, closed: boolean, userName?: string) {
    const m = await this.repo.manifestForTab(uid);
    if (!m) throw new NotFoundException('Manifest not found');
    if (!m.invoiceId) throw new BadRequestException('العربية دي مش مربوطة بفاتورة');
    if (closed && m.closedAt) throw new ConflictException('التاب مقفول بالفعل');
    if (!closed && !m.closedAt) throw new ConflictException('التاب مفتوح أصلاً');
    return this.repo.setManifestClosed(m.id, closed ? new Date() : null, closed ? (userName ?? null) : null);
  }

  // بوابة العميل: قايمة فواتيره عشان تابات «فاتورة N / استلامات N»
  async myInvoices(partyUid: string | undefined) {
    if (!partyUid) throw new ForbiddenException('No party linked to this account');
    return this.repo.clientInvoiceList(partyUid);
  }

  /**
   * بوابة العميل: تابات عربيات فاتورته. نفس حسبة الكشف الداخلي بالظبط، بس مقصورة على
   * فواتيره هو، ومن غير سباكة داخلية — اسم الخزنة اللي اتدفع منها المصروف ما بيخرجش،
   * ولا حالة قفل التاب (دي إدارية) ولا بيانات السائق.
   */
  async myManifestTabs(partyUid: string | undefined, invoiceUid: string) {
    if (!partyUid) throw new ForbiddenException('No party linked to this account');
    if (!(await this.repo.invoiceBelongsToClient(partyUid, invoiceUid))) {
      throw new NotFoundException('Invoice not found');
    }
    const { currency, tabs } = await this.manifestTabs(invoiceUid);
    return {
      currency,
      tabs: tabs.map((t) => ({
        id: t.id,
        no: t.no,
        date: t.date,
        clientName: t.clientName,
        vehicleLabel: t.vehicleLabel,
        vehicleNo: t.vehicleNo,
        trailerNo: t.trailerNo,
        driverName: t.driverName,
        // الرقم القومي وتليفون السائق بيانات شخصية — مابتخرجش للعميل.
        status: t.status,
        note: t.note,
        items: t.items,
        itemsTotal: t.itemsTotal,
        expenses: t.expenses.map((e) => ({
          id: e.id, date: e.date, note: e.note, category: e.category, amount: e.amount,
        })),
        expensesTotal: t.expensesTotal,
      })),
    };
  }

  // بوابة العميل: نفس الفاتورة بشكل الشيت، مقصورة على طرف الحساب الداخل
  async myInvoice(partyUid: string | undefined, invoiceUid: string) {
    if (!partyUid) throw new ForbiddenException('No party linked to this account');
    const data = await this.repo.clientInvoice(partyUid, invoiceUid);
    if (!data) throw new NotFoundException('Invoice not found');
    return data;
  }

  // ناولون/شاي بيتخصموا نقدًا — كل واحد لازمه خزينة (خاصة بيه أو خزينة الفاتورة).
  private assertTreasuryForExtras(dto: CreateInvoiceDto | UpdateInvoiceDto) {
    if (dto.fake) return;
    // على مقاول: الخزنة مطلوبة بس للجزء المدفوع الآن.
    const missingFreight = dto.items.some((it) => (it.freight ?? 0) > 0 && (!it.freightContractorId || (it.freightPaid ?? 0) > 0) && !it.freightTreasuryId && !dto.treasuryId);
    const missingTea = dto.items.some((it) => (it.tea ?? 0) > 0 && !it.teaTreasuryId && !dto.treasuryId);
    if (missingFreight || missingTea) {
      throw new BadRequestException('حددت ناولوناً أو شاياً. اختر الخزنة التي يخرج منها المبلغ');
    }
  }

  async create(dto: CreateInvoiceDto, createdById?: number) {
    this.assertTreasuryForExtras(dto);
    const { itemsTotal, chargesTotal, total } = this.totals(dto);
    const paid = dto.paid || 0;
    const discount = dto.discount && dto.discount > 0 ? Math.min(dto.discount, total) : 0;
    const isSale = dto.kind === InvoiceKind.SALE;
    const inv = await this.repo.create(dto, { itemsTotal, chargesTotal, paid, discount, isSale, createdById });
    if (inv) {
      await this.repo.syncLastPrices(await this.repo.productIdsOf(inv.uid));
      await recomputePercentDiscounts(this.prisma, [inv.partyId]);
    }
    return inv;
  }

  // نفس فحوصات التعديل من غير ما يتسجّل — لتعديل غير المالك قبل ما يستنى الموافقة
  validate(dto: UpdateInvoiceDto) {
    this.assertTreasuryForExtras(dto);
    this.totals(dto);
  }

  async update(id: string, dto: UpdateInvoiceDto, createdById?: number) {
    this.assertTreasuryForExtras(dto);
    const { itemsTotal, chargesTotal, total } = this.totals(dto);
    const paid = dto.paid ?? 0;
    const discount = dto.discount && dto.discount > 0 ? Math.min(dto.discount, total) : 0;
    // أصناف الفاتورة قبل وبعد التعديل — صنف اتشال منها ممكن آخر سعر له يتغيّر.
    const before = await this.repo.productIdsOf(id);
    const prev = await this.repo.partyIdOf(id);
    const inv = await this.repo.update(id, dto, { itemsTotal, chargesTotal, paid, discount, createdById });
    await this.repo.syncLastPrices([...new Set([...before, ...(await this.repo.productIdsOf(id))])]);
    // عميل جديد على الفاتورة: كشف العربية ورحلة السائق والعطلة وفرق الوزن ينتقلوا له.
    if (prev) await recomputePercentDiscounts(this.prisma, [prev.partyId, ...(inv ? [inv.partyId] : [])]);
    if (prev && inv && inv.partyId !== prev.partyId) {
      await propagateDocParty(this.prisma, { invoiceId: prev.id }, prev.partyId, inv.partyId);
    }
    // بند الشفتنة اتغيّر: كشف العربية ورصيد الكراتين والعمالة يتبعوه.
    if (prev) await syncDocCosts(this.prisma, { invoiceId: prev.id }, createdById);
    return inv;
  }

  /**
   * ترحيل فاتورة بيع معلقة: نفس مسار التعديل بنفس بياناتها بالظبط، مع pending: false —
   * فبيتفحص الرصيد الفعلي في مخزن الفاتورة، وبعدها بس تتسجّل حركاتها (حساب وخزنة ومخزون).
   */
  async post(uid: string, createdById?: number) {
    const inv = await this.repo.findOne(uid);
    if (!inv) throw new NotFoundException('Invoice not found');
    if (!inv.pending) throw new ConflictException('هذه الفاتورة مرحّلة بالفعل');
    return this.update(uid, { ...this.dtoFromInvoice(inv), pending: false }, createdById);
  }

  /**
   * «حفظ وترحيل» من غير ما يتغيّر أي حاجة في الفاتورة المعلقة = ترحيل بس. الترحيل مش
   * تعديل، فما بيستناش موافقة المالك (الموافقة للتعديل والحذف). لو فيه أي تغيير في
   * البيانات بيرجع false، والتعديل بيروح للموافقة زي العادي.
   */
  async isPostOnly(uid: string, dto: UpdateInvoiceDto) {
    if (dto.pending !== false || dto.fake) return false;
    const inv = await this.repo.findOne(uid);
    if (!inv || !inv.pending) return false;
    return sameContent(this.dtoFromInvoice(inv), dto);
  }

  private dtoFromInvoice(inv: NonNullable<Awaited<ReturnType<InvoicesRepository['findOne']>>>): UpdateInvoiceDto {
    return {
      date: inv.date.toISOString(),
      partyId: inv.party.uid,
      warehouseId: inv.warehouse.uid,
      items: inv.items.map((it) => ({
        productId: it.product.uid,
        qty: it.qty,
        price: it.price,
        freight: it.freight,
        freightTreasuryId: it.freightTreasury?.uid,
        freightNote: it.freightNote ?? undefined,
        freightContractorId: it.freightContractor?.uid,
        freightPaid: it.freightPaid,
        tea: it.tea,
        teaTreasuryId: it.teaTreasury?.uid,
        teaNote: it.teaNote ?? undefined,
        commissionQty: it.commissionQty,
        commissionPrice: it.commissionPrice,
        commissionPartyId: it.commissionParty?.uid,
      })),
      charges: inv.charges.map((c) => ({
        chargeTypeId: c.chargeType.uid,
        qty: c.qty,
        price: c.price,
        note: c.note ?? undefined,
        manifestId: c.manifest?.uid,
      })),
      paid: inv.paid,
      discount: inv.discount,
      fake: false,
      treasuryId: inv.treasury?.uid,
      note: inv.note ?? undefined,
    };
  }

  // إجمالي الفاتورة = إجمالي الأصناف (تجارة) + إجمالي بنود الشحن (شحن).
  private totals(dto: CreateInvoiceDto | UpdateInvoiceDto) {
    if (!dto.items.length && !dto.charges?.length) {
      throw new BadRequestException('أضف صنفاً أو بند شحن واحداً على الأقل');
    }
    const itemsTotal = dto.items.reduce((s, it) => s + it.qty * it.price, 0);
    const chargesTotal = (dto.charges ?? []).reduce((s, c) => s + (c.qty ?? 1) * c.price, 0);
    return { itemsTotal, chargesTotal, total: itemsTotal + chargesTotal };
  }

  updateCommission(uid: string, dto: CommissionDto) { return this.repo.updateCommission(uid, dto); }

  async remove(id: string, cascade: boolean) {
    const inv = await this.repo.findByUid(id);
    if (!inv) throw new NotFoundException('Invoice not found');
    await this.repo.assertRemovable(inv.id);
    if (!cascade) {
      const related = await this.repo.countRelatedTransactions(inv.id);
      if (related > 0) {
        throw new ConflictException(`يوجد ${related} حركة مالية مرتبطة بهذه الفاتورة — أكّد حذفها معها لحذف الفاتورة`);
      }
    }
    const owner = await this.repo.partyIdOf(id);
    const products = await this.repo.productIdsOf(id);
    const trucks = await this.prisma.manifest.findMany({ where: { invoiceId: inv.id }, select: { id: true } });
    const res = await this.repo.remove(id);
    for (const t of trucks) await syncManifestCosts(this.prisma, t.id);
    await this.repo.syncLastPrices(products);
    if (owner) await recomputePercentDiscounts(this.prisma, [owner.partyId]);
    return res;
  }

  peekNextNo(partyUid: string) { return this.repo.peekNextNo(partyUid); }
}
