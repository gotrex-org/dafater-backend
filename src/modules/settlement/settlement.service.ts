import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BalancesService } from '../balances/balances.service';
import { SettlementRepository } from './settlement.repository';
import { DocKind, SettlementItemsRepository, normalizeAr, splitRow } from './settlement-items.repository';
import { QTY_EPS, splitQty } from './item-split';
import { LEDGER_TYPES, LedgerRow, SettlementLedgerRepository } from './settlement-ledger.repository';
import { SettlementTrucks } from './settlement-trucks';
import { SettlementShipping } from './settlement-shipping';
import {
  CreatePartnerDto, CreatePriceListDto, PartnerUpsertDto, SelectInvoicesDto,
  SetItemWeekDto, UpdatePartnerVehicleDto, UpdatePriceListDto,
  CapitalMovementDto, FixedRateDto, PostedItemDto, SelectItemsDto, SelectManifestsDto, ShippingAmountDto,
} from './dto/settlement.dto';

/**
 * تقريب لقرشين. `Math.round` يقرّب السالب لأعلى (‎-0.005 → ‎-0‎)، فالخسارة كانت
 * تُقرَّب لصالح الاسم بنصف قرش — نقرّب القيمة المطلقة ثم نعيد الإشارة.
 */
const r2 = (n: number) => (n < 0 ? -Math.round(-n * 100) / 100 : Math.round(n * 100) / 100);
const day = (d: Date) => d.toISOString().slice(0, 10);
/** منتصف ليل UTC لهذا اليوم — كل أعمدة التواريخ في النظام مخزّنة كذلك. */
const utcDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);

/** مَن يطلب — المدير يرى كل التصفيات، وغيره يرى المرتبطة بحسابه فقط. */
export interface Requester {
  intId: number;
  admin: boolean;
}

/** قائمة أسعار فترة، جاهزة للبحث بالصنف. */
interface WeekPrices {
  uid: string;
  supplierId: number;
  weekStart: Date;
  weekEnd: Date;
  prices: Map<number, number>;
}

/** سطر صنف في عربية. `null` في سعر الشراء = لا يوجد سعر معروف للصنف. */
export interface VehicleLine {
  id: string;
  productId: string;
  productName: string;
  unit: string | null;
  qty: number;
  salePrice: number | null;
  purchasePrice: number | null;
  capital: number | null;
  profit: number | null;
  weekId: string | null;
  weekStart: string | null;
  weekEnd: string | null;
  weekForced: boolean;
}

type PartnerRow = Awaited<ReturnType<SettlementRepository['partnerByUid']>>;
type CapitalMovementRow = Awaited<ReturnType<SettlementRepository['capitalMovements']>>[number];

@Injectable()
export class SettlementService {
  constructor(
    private repo: SettlementRepository,
    private items: SettlementItemsRepository,
    private ledger: SettlementLedgerRepository,
    private balances: BalancesService,
    private trucks: SettlementTrucks,
    private shipping: SettlementShipping,
  ) {}

  // ------------------------------- الأسماء -------------------------------

  private present(p: PartnerRow) {
    return {
      id: p.uid,
      name: p.name,
      shareBasis: p.shareBasis,
      capital: p.capital,
      cartonExpense: p.cartonExpense,
      shippingEnabled: p.shippingEnabled,
      active: p.active,
      note: p.note,
      suppliers: p.suppliers.map((s) => ({
        id: s.supplier.uid,
        name: s.supplier.name,
        currency: s.supplier.currency,
      })),
      user: p.user ? { id: p.user.uid, name: p.user.name, username: p.user.username } : null,
    };
  }

  /** الأسماء اللي الطالب مسموح له يشوفها. */
  async partners(me: Requester) {
    const rows = me.admin ? await this.repo.partners() : await this.repo.partnersForUser(me.intId);
    return rows.map((p) => this.present(p));
  }

  /**
   * تصفية الاسم ده، بعد التأكد إن الطالب من حقه يشوفها. غير الأدمن مربوط
   * بحسابه بس — عشان اسم ما يشوفش تصفية اسم تاني من الـ selector.
   */
  private async access(partnerUid: string, me: Requester) {
    const partner = await this.repo.partnerByUid(partnerUid);
    if (!me.admin && partner.userId !== me.intId) {
      throw new ForbiddenException('هذه التصفية ليست خاصة بحسابك');
    }
    return partner;
  }

  /** ids الموردين المرتبطين بالشريك. فارغة = لا يوجد مورد، فلا أصناف تُحسب. */
  private supplierIds(partner: PartnerRow) {
    return partner.suppliers.map((s) => s.supplierId);
  }

  /** قوائم الأسعار تفيد فقط عند وجود مورد محدد. */
  private usesPriceLists(partner: PartnerRow) {
    return partner.suppliers.length > 0;
  }

  private requireSuppliersForLists(partner: PartnerRow) {
    const ids = this.supplierIds(partner);
    if (!ids.length) {
      throw new BadRequestException(
        `لا يوجد مورد محدد لـ «${partner.name}»، لذلك لا توجد قوائم أسعار. حدد المورد من إعدادات التصفية.`,
      );
    }
    return ids;
  }

  async createPartner(dto: CreatePartnerDto) {
    const { data, supplierIds } = await this.partnerData(dto);
    // على الإنشاء لا يوجد ما يُحذف، فـ `create` وحدها
    if (supplierIds) data.suppliers = { create: supplierIds.map((supplierId) => ({ supplierId })) };
    const partner = await this.repo.createPartner({ ...data, name: dto.name.trim() });
    await this.syncLedger(await this.repo.partnerByUid(partner.uid));
    return this.present(partner);
  }

  async updatePartner(uid: string, dto: PartnerUpsertDto) {
    const partner = await this.repo.partnerByUid(uid);
    const { data, supplierIds } = await this.partnerData(dto);
    if (dto.name !== undefined) data.name = dto.name.trim();
    // استبدال كامل لمجموعة الموردين — قائمة اختيار، لا سجل تاريخي
    if (supplierIds) {
      data.suppliers = {
        deleteMany: {},
        create: supplierIds.map((supplierId) => ({ supplierId })),
      };
    }
    const updated = await this.repo.updatePartner(partner.id, data);
    // الطريقة أو الاسم أو رأس المال الافتتاحي اتغيّروا: حسابه في البرنامج يتبعهم
    await this.syncLedger(await this.repo.partnerByUid(uid));
    return this.present(updated);
  }

  private async partnerData(dto: PartnerUpsertDto) {
    const data: Record<string, unknown> = {};
    if (dto.shareBasis !== undefined) data.shareBasis = dto.shareBasis;
    if (dto.capital !== undefined) data.capital = dto.capital;
    if (dto.cartonExpense !== undefined) data.cartonExpense = dto.cartonExpense;
    if (dto.shippingEnabled !== undefined) data.shippingEnabled = dto.shippingEnabled;
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.note !== undefined) data.note = dto.note || null;
    if (dto.userId !== undefined) {
      data.userId = dto.userId ? (await this.repo.findUserByUid(dto.userId)).id : null;
    }
    let supplierIds: number[] | undefined;
    if (dto.supplierIds !== undefined) {
      const ids = await Promise.all(
        (dto.supplierIds ?? []).map(async (u) => (await this.repo.findPartyByUid(u)).id),
      );
      supplierIds = [...new Set(ids)];
    }
    return { data, supplierIds };
  }

  async deletePartner(uid: string) {
    const partner = await this.repo.partnerByUid(uid);
    await this.repo.deletePartner(partner.id);
    // حسابه في البرنامج مالوش لازمة من غير التصفية (حركاته بتتمسح معاه)
    if (partner.partyId) await this.ledger.deleteParty(partner.partyId);
    return { ok: true };
  }

  // ---------------------------- قوايم الأسعار ----------------------------

  private async weeks(supplierIds: number[]): Promise<WeekPrices[]> {
    if (!supplierIds.length) return [];
    const lists = await this.repo.priceLists(supplierIds);
    return lists.map((l) => ({
      uid: l.uid,
      supplierId: l.supplierId,
      weekStart: l.weekStart,
      weekEnd: l.weekEnd,
      prices: new Map(l.items.map((i) => [i.productId, i.price])),
    }));
  }

  /**
   * القايمة اللي تاريخ الفاتورة واقع في فترتها وفيها سعر للصنف ده. الفترات
   * مابتتعارضش لنفس المورد، لكن اسم مربوط بأكتر من مورد ممكن يلاقي أكتر من
   * قايمة — فبناخد أحدث بداية، وده ثابت ومتوقّع.
   */
  private weekFor(weeks: WeekPrices[], date: Date, productId: number): WeekPrices | null {
    const t = date.getTime();
    let found: WeekPrices | null = null;
    for (const w of weeks) {
      if (w.weekStart.getTime() > t || t > w.weekEnd.getTime()) continue;
      if (!w.prices.has(productId)) continue;
      if (!found || w.weekStart.getTime() > found.weekStart.getTime()) found = w;
    }
    return found;
  }

  /** أي قايمة فترتها شايلة التاريخ — للتنبيه «الصنف مش متسعّر في الفترة دي». */
  private periodFor(weeks: WeekPrices[], date: Date): WeekPrices | null {
    const t = date.getTime();
    return weeks.find((w) => w.weekStart.getTime() <= t && t <= w.weekEnd.getTime()) ?? null;
  }

  async priceLists(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    // القراءة محمية مثل الكتابة: صاحب تصفية ثابتة لا شأن له بقوائم الأسعار،
    // والواجهة تخفيها عنه فلا يصح أن يقرأها من الـ API
    this.assertListScope(partner, me);
    const ids = this.supplierIds(partner);
    if (!ids.length) return [];
    const lists = await this.repo.priceLists(ids);
    // «الأحدث» بتتحسب لكل مورد لوحده — دي اللي غير الأدمن مسموح له يعدّلها
    const latestBySupplier = new Map<number, string>();
    for (const l of lists) latestBySupplier.set(l.supplierId, l.uid);
    return lists
      .map((l) => ({
        id: l.uid,
        supplier: { id: l.supplier.uid, name: l.supplier.name },
        weekStart: day(l.weekStart),
        weekEnd: day(l.weekEnd),
        note: l.note,
        itemCount: l.items.length,
        latest: latestBySupplier.get(l.supplierId) === l.uid,
        items: l.items.map((i) => ({
          id: i.uid,
          productId: i.product.uid,
          productName: i.product.name,
          unit: i.product.unit,
          price: i.price,
        })),
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
      }))
      .reverse(); // الأحدث فوق في العرض
  }

  /**
   * الفترة لازم تكون سليمة ومابتتعارضش مع قايمة تانية لنفس المورد — لأن فترتين
   * متداخلتين معناها إن تاريخ فاتورة واحد له سعرين، والحسبة تبقى عشوائية.
   */
  private async assertPeriodFree(supplierId: number, start: Date, end: Date, exceptUid?: string) {
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException('تاريخ النهاية يجب أن يكون بعد تاريخ البداية أو مساوياً له');
    }
    const clash = await this.repo.overlappingList(supplierId, start, end, exceptUid);
    if (clash) {
      throw new BadRequestException(
        `هذه الفترة متداخلة مع قائمة من ${day(clash.weekStart)} إلى ${day(clash.weekEnd)}. عدّلها بدلاً من إضافة قائمة جديدة`,
      );
    }
  }

  /** المورد اللي القايمة الجديدة بتتسجّل عليه: المبعوت، وإلا الوحيد المربوط بالاسم. */
  private async resolveListSupplier(partner: PartnerRow, supplierUid?: string) {
    const ids = this.requireSuppliersForLists(partner);
    if (supplierUid) {
      const party = await this.repo.findPartyByUid(supplierUid);
      if (!ids.includes(party.id)) {
        throw new BadRequestException(`«${party.name}» ليس من موردي «${partner.name}»`);
      }
      return party.id;
    }
    if (ids.length > 1) throw new BadRequestException('حدد المورد، فهذا الاسم مرتبط بأكثر من مورد');
    return ids[0];
  }

  /**
   * قوائم الأسعار تُستخدم في التصفية برأس المال فقط، لأنها مصدر سعر الشراء.
   * صاحب تصفية ثابتة لا يكتب فيها وإن مُنح الصلاحية بالخطأ.
   */
  private assertListScope(partner: PartnerRow, me: Requester) {
    if (!me.admin && partner.shareBasis === 'FIXED') {
      throw new ForbiddenException('طريقة حسابك تصفية ثابتة، فلا تُستخدم قوائم الأسعار');
    }
  }

  async createPriceList(partnerUid: string, dto: CreatePriceListDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.assertListScope(partner, me);
    const supplierId = await this.resolveListSupplier(partner, dto.supplierId);
    // أسطر بسعر صفر ما بتتسجّلش — الصنف اللي مالوش سعر الفترة دي يفضل بره القايمة.
    const items = dto.items.filter((i) => i.price > 0);
    if (!items.length) throw new BadRequestException('أضف سعراً لصنف واحد على الأقل');
    if (items.length !== new Set(items.map((i) => i.productId)).size) {
      throw new BadRequestException('يوجد صنف مكرر في القائمة');
    }
    const weekStart = utcDay(dto.weekStart);
    const weekEnd = utcDay(dto.weekEnd);
    if (!me.admin) {
      // غير المدير لا يضيف فترة سابقة: الحسابات القديمة تقرأ منها، ومَن
      // يُحسب نصيبه من هذه الأرقام لا يعيد تسعير الماضي.
      const lists = await this.repo.priceLists([supplierId]);
      const latest = lists[lists.length - 1];
      if (latest && weekStart.getTime() <= latest.weekEnd.getTime()) {
        throw new ForbiddenException(
          'إضافة فترة سابقة للمدير فقط، لأن الحسابات السابقة تقرأ منها',
        );
      }
    }
    await this.assertPeriodFree(supplierId, weekStart, weekEnd);
    const list = await this.repo.createPriceList(supplierId, weekStart, weekEnd, dto, items);
    return {
      id: list.uid,
      weekStart: day(list.weekStart),
      weekEnd: day(list.weekEnd),
      itemCount: list.items.length,
    };
  }

  /**
   * تعديل قايمة. غير الأدمن (صاحب الاسم نفسه) مسموح له بأحدث قايمة بس ومش
   * مسموح له ينقل تواريخها: اللي نصيبه بيتحسب من الأرقام دي مايقدرش يرجع
   * يغيّر فترات قديمة الحسابات اتبنت عليها.
   */
  async updatePriceList(partnerUid: string, uid: string, dto: UpdatePriceListDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.assertListScope(partner, me);
    const ids = this.requireSuppliersForLists(partner);
    const lists = await this.repo.priceLists(ids);
    const target = lists.find((l) => l.uid === uid);
    if (!target) throw new NotFoundException('قائمة الأسعار غير موجودة لموردي هذا الاسم');

    if (!me.admin) {
      const latest = lists.filter((l) => l.supplierId === target.supplierId).pop();
      if (latest?.uid !== uid) {
        throw new ForbiddenException('تعديل القوائم السابقة للمالك فقط، لأن الحسابات القديمة تقرأ منها');
      }
      const movesStart = dto.weekStart && day(target.weekStart) !== dto.weekStart;
      const movesEnd = dto.weekEnd && day(target.weekEnd) !== dto.weekEnd;
      if (movesStart || movesEnd) {
        throw new ForbiddenException('تغيير تواريخ الفترة للمالك فقط');
      }
    }

    if (dto.items?.length && dto.items.length !== new Set(dto.items.map((i) => i.productId)).size) {
      throw new BadRequestException('يوجد صنف مكرر في القائمة');
    }
    const weekStart = dto.weekStart ? utcDay(dto.weekStart) : undefined;
    const weekEnd = dto.weekEnd ? utcDay(dto.weekEnd) : undefined;
    if (weekStart || weekEnd) {
      await this.assertPeriodFree(
        target.supplierId,
        weekStart ?? target.weekStart,
        weekEnd ?? target.weekEnd,
        uid,
      );
    }
    const list = await this.repo.updatePriceList(uid, dto, weekStart, weekEnd);
    return {
      id: list.uid,
      weekStart: day(list.weekStart),
      weekEnd: day(list.weekEnd),
      itemCount: list.items.length,
    };
  }

  /**
   * الأصناف التي تُحسب للشريك: أصناف المورد المحدد فقط، مستخرجة من فواتير
   * الشراء منه. بدون مورد لا توجد أصناف، فلا شيء يُحسب.
   */
  private async scopeProducts(partner: PartnerRow, onlySupplierId?: number) {
    const all = this.supplierIds(partner);
    const ids = onlySupplierId ? all.filter((i) => i === onlySupplierId) : all;
    if (!ids.length) return { ids: [] as number[], rows: [] };
    const lines = await this.repo.purchaseLines(ids);
    // فاتورة شراء دولار: سعرها بالجنيه من دورة الدولار (FIFO على دفعات الوكيل)، وغير
    // المسعّرة بالكامل بعد بدون سعر.
    const fifo = lines.some((l) => l.invoice.currency === 'USD') ? await this.balances.usdFifo() : null;
    const usdRate = (invoiceId: number) => {
      const f = fifo?.byInvoice.get(invoiceId);
      return f && f.unpricedUsd <= 1e-9 && f.rate > 0 ? f.rate : 0;
    };
    return {
      ids: [...new Set(lines.map((l) => l.product.id))],
      rows: lines.map((l) => ({
        product: l.product,
        price: l.price,
        currency: l.invoice.currency,
        rate: l.invoice.currency === 'USD' ? usdRate(l.invoice.id) : (l.invoice.exchangeRate ?? 0),
      })),
    };
  }

  /**
   * أصناف المورد مع سعر مقترح بالجنيه: سعر أحدث قائمة، وإلا آخر سعر شراء بعد
   * تحويله بسعر صرف فاتورته. مورد دولاري بدون سعر صرف يُرجع `null`، لأن وضع
   * رقم بالدولار في خانة جنيه أسوأ من تركها فارغة.
   */
  async products(partnerUid: string, me: Requester, supplierUid?: string) {
    const partner = await this.access(partnerUid, me);
    // أسعار شراء المورد تظهر هنا، وهي من قوائم الأسعار — نفس حدود القراءة
    this.assertListScope(partner, me);
    let only: number | undefined;
    if (supplierUid) {
      only = (await this.repo.findPartyByUid(supplierUid)).id;
      // المورد المطلوب لازم يكون من موردي الشريك، وإلا كان الـ endpoint
      // بيكشف قوائم أسعار أي مورد في النظام لصاحب أي تصفية.
      if (!this.supplierIds(partner).includes(only)) {
        throw new BadRequestException('هذا المورد ليس من موردي هذا الشريك');
      }
    }
    const [{ rows }, weeks] = await Promise.all([
      this.scopeProducts(partner, only),
      this.weeks(only ? [only] : this.supplierIds(partner)),
    ]);
    const lastList = new Map<number, number>();
    for (const w of weeks) for (const [pid, price] of w.prices) lastList.set(pid, price);

    const byId = new Map<number, {
      id: string; name: string; unit: string | null; hidden: boolean;
      lastPurchasePrice: number | null; lastPurchaseCurrency: string;
      lastListPrice: number | null;
    }>();
    for (const row of rows) {
      const usd = row.currency === 'USD';
      byId.set(row.product.id, {
        id: row.product.uid,
        name: row.product.name,
        unit: row.product.unit,
        hidden: row.product.hidden,
        lastPurchasePrice: row.price > 0
          ? (usd ? (row.rate > 0 ? r2(row.price * row.rate) : null) : row.price)
          : null,
        lastPurchaseCurrency: row.currency,
        lastListPrice: lastList.get(row.product.id) ?? null,
      });
    }
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }

  // ------------------------------- العربيات -------------------------------

  /**
   * حساب عربية واحدة لشريك طريقته «برأس المال»:
   *   رأس مال الأصناف = Σ (الكمية × سعر الشراء من قائمة أسعار فترتها)
   *   صافي الربح      = إجمالي البيع − إجمالي الشراء − مصروف التشغيل
   *   النسبة          = رأس ماله ÷ رأس مال الأصناف × 100، بحد أقصى 100%
   *   النصيب          = صافي الربح × النسبة (مكسب أو خسارة)
   * الأصناف خارج أصناف المورد والبنود الخدمية يتم تجاهلها، والصنف بدون سعر
   * معروف يُستبعد ولا يُحسب بصفر.
   */
  private computeVehicle(
    invoice: Awaited<ReturnType<SettlementRepository['saleInvoices']>>[number],
    weeks: WeekPrices[],
    scopeIds: Set<number>,
    partner: PartnerRow,
    moves: CapitalMovementRow[],
  ) {
    const warnings: string[] = [];

    // فاتورة بالدولار: أسعار البيع تُحوَّل للجنيه بسعر صرف الفاتورة. وبدون سعر
    // صرف لا نُقدّر: الربح والنصيب يرجعان null ويُستبعدان من الإجماليات.
    const usdNoRate = invoice.currency === 'USD' && !(invoice.exchangeRate && invoice.exchangeRate > 0);
    const rate = invoice.currency === 'USD' ? (invoice.exchangeRate || 0) : 1;
    if (usdNoRate) warnings.push('فاتورة بالدولار بدون سعر صرف. الربح والنصيب غير محسوبين');

    const forced = new Map(invoice.itemWeeks.map((w) => [w.productId, w.priceList]));
    const period = this.periodFor(weeks, invoice.date);

    const lines: VehicleLine[] = [];
    let capital = 0;
    let grossProfit = 0;
    let salesValue = 0;
    let cartons = 0;
    let unpriced = 0;

    for (const item of invoice.items) {
      if (item.product.service) continue;                     // بنود خدمية خارج الحساب
      if (!scopeIds.has(item.product.id)) continue;           // صنف ليس من أصناف المورد

      const forcedList = forced.get(item.product.id);
      const week = forcedList
        ? weeks.find((w) => w.uid === forcedList.uid) ?? null
        : this.weekFor(weeks, invoice.date, item.product.id);
      // سعر صفر ليس سعراً معروفاً — يُعامل مثل غير المسعّر
      const listed = week?.prices.get(item.product.id);
      const purchasePrice = listed && listed > 0 ? listed : null;

      const salePrice = usdNoRate ? null : item.price * rate;
      if (salePrice !== null) salesValue += salePrice * item.qty;

      if (purchasePrice === null) {
        unpriced += 1;
        warnings.push(
          period
            ? `${item.product.name}: لا يوجد سعر في قائمة ${day(period.weekStart)} → ${day(period.weekEnd)}`
            : `${item.product.name}: لا توجد قائمة أسعار لتاريخ الفاتورة`,
        );
      } else {
        capital += item.qty * purchasePrice;
        if (salePrice !== null) grossProfit += (salePrice - purchasePrice) * item.qty;
        // الكراتين تُعد على الأصناف المسعّرة فقط، وإلا خُصم مصروف التشغيل على
        // بضاعة ربحها مستبعد فظهرت خسارة غير حقيقية.
        cartons += item.qty;
      }

      lines.push({
        id: item.uid,
        productId: item.product.uid,
        productName: item.product.name,
        unit: item.product.unit,
        qty: item.qty,
        salePrice: salePrice === null ? null : r2(salePrice),
        purchasePrice: purchasePrice === null ? null : r2(purchasePrice),
        capital: purchasePrice === null ? null : r2(item.qty * purchasePrice),
        profit: purchasePrice === null || salePrice === null
          ? null
          : r2((salePrice - purchasePrice) * item.qty),
        weekId: week?.uid ?? null,
        weekStart: week ? day(week.weekStart) : null,
        weekEnd: week ? day(week.weekEnd) : null,
        weekForced: forced.has(item.product.id),
      });
    }

    const vehicleRow = invoice.partnerVehicles[0];
    const cartonsOverridden = vehicleRow?.cartons != null;
    const effectiveCartons = cartonsOverridden ? vehicleRow!.cartons! : cartons;
    const opExpense = effectiveCartons * partner.cartonExpense;
    const profit = usdNoRate ? null : grossProfit - opExpense;

    // رأس ماله وقت الفاتورة، لا رأس ماله اليوم: الإضافة أو النقص بعد تاريخ
    // الفاتورة لا يعيد حساب نصيبه فيها
    const ownCapital = this.capitalAt(partner, invoice.date, moves);

    // صنف واحد بدون سعر يوقف حساب الفاتورة كلها حتى يُسعَّر. حساب النسبة على
    // رأس المال الباقي كان يرفعها رفعاً غير حقيقي: رأس ماله 60,000 وفاتورة
    // رأس مالها 120,000 فيها صنف بـ 70,000 بدون سعر → 100% بدل 50%.
    const needsPricing = unpriced > 0;
    const percent = capital > 0 && !needsPricing
      ? Math.min(100, (ownCapital / capital) * 100)
      : 0;
    const share = profit === null || needsPricing ? null : (profit * percent) / 100;

    if (needsPricing) {
      warnings.push(
        `${unpriced} صنف بدون سعر في هذه الفاتورة. الفاتورة كلها غير محسوبة حتى تُسعَّر أصنافها`,
      );
    } else if (capital === 0 && lines.length) {
      warnings.push('لا يوجد صنف مسعّر في هذه الفاتورة، فالنصيب غير محسوب');
    }

    const plates = invoice.manifests
      .map((m) => [m.vehicleNo, m.trailerNo].filter(Boolean).join(' / '))
      .filter(Boolean);

    return {
      id: invoice.uid,
      /** داخلة في التصفية؟ — بيستخدمها جدول اختيار الفواتير */
      selected: invoice.partnerVehicles.length > 0,
      invoiceNo: invoice.no,
      date: invoice.date,
      hidden: invoice.hidden,
      clientName: invoice.party?.name ?? '',
      currency: invoice.currency,
      exchangeRate: invoice.exchangeRate,
      needsRate: usdNoRate,
      // تاريخ الفاتورة خارج كل فترات قوائم الأسعار — تنبيه أحمر، وبدون حساب بصفر
      noPricePeriod: !period && lines.length > 0,
      // رقم العربية (رأس + مقطورة) من كشف العربية المربوط بالفاتورة
      vehicleNo: plates.join(' + ') || null,
      vehicleLabel: invoice.manifests.map((m) => m.vehicleLabel).find(Boolean) ?? null,
      manifestNo: invoice.manifests.map((m) => m.no).join(' + ') || null,
      capital: r2(capital),
      salesValue: usdNoRate ? null : r2(salesValue),
      cartons: r2(effectiveCartons),
      cartonsOverridden,
      opExpense: r2(opExpense),
      /** رأس ماله في تاريخ هذه الفاتورة — بسط معادلة النسبة */
      ownCapital: r2(ownCapital),
      percent: r2(percent),
      grossProfit: usdNoRate ? null : r2(grossProfit),
      profit: profit === null ? null : r2(profit),
      share: share === null ? null : r2(share),
      /** النصيب محسوب على إيه — بيظهر في التفاصيل */
      // خام (مش مقرّب) — الإجماليات بتجمع عليه وتقرّب مرة واحدة في الآخر
      rawProfit: profit,
      rawShare: share,
      rawCapital: capital,
      rawSales: usdNoRate ? null : salesValue,
      // صف PartnerVehicle — مفتاح حركة نصيبه في حسابه (syncLedger)
      rowId: vehicleRow?.id ?? null,
      note: vehicleRow?.note ?? null,
      itemCount: lines.length,
      unpricedCount: unpriced,
      /** فيها صنف بدون سعر، فكلها غير محسوبة وخارج الإجماليات */
      needsPricing,
      warnings,
      lines,
    };
  }

  /**
   * عربيات الشريك (طريقة رأس المال). `onlySelected` تقصر النتيجة على المحدد له،
   * وفي كل الحالات صفوف `partnerVehicles` المرفقة تخص هذا الشريك وحده حتى لا
   * يُقرأ تعديل كراتين شريك آخر أو تظهر فاتورته كأنها محددة هنا.
   */
  private async vehicles(partner: PartnerRow, onlySelected: boolean) {
    const { ids: scopeIds } = await this.scopeProducts(partner);
    if (!scopeIds.length) return [];
    const [weeks, invoices, moves] = await Promise.all([
      this.weeks(this.supplierIds(partner)),
      this.repo.saleInvoices(scopeIds, partner.id, onlySelected),
      this.repo.capitalMovements(partner.id),
    ]);
    const scopeSet = new Set(scopeIds);
    return invoices.map((inv) => this.computeVehicle(inv, weeks, scopeSet, partner, moves));
  }

  /**
   * رأس المال كما كان في تاريخ معين = الافتتاحي + الحركات حتى ذلك التاريخ.
   * الحركة اللاحقة لا ترفع نسبته في فاتورة سابقة لها.
   */
  private capitalAt(partner: PartnerRow, date: Date, moves: CapitalMovementRow[]) {
    const t = date.getTime();
    return moves.reduce(
      (sum, m) => (m.date.getTime() <= t ? sum + m.amount : sum),
      partner.capital,
    );
  }

  /**
   * شاشة التصفية. المحتوى يتبع طريقة التصفية: «برأس المال» تعرض الفواتير
   * الكاملة وإجمالياتها، و«تصفية ثابتة» تعرض فواتير الشراء ومستحق كل واحدة.
   */
  async overview(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    // حساب المورد (إيداعات ورصيد) للمدير فقط — الشريك يرى تصفيته لا حساب المورد
    const supplierAccount = me.admin ? await this.supplierAccount(partner) : null;

    // تصفية الشحن خيار إضافي مع أي طريقة: عربياتها جنب فواتير/أصناف الطريقة، زي الأصناف
    const shipList = this.shippingOn(partner) ? await this.shipping.list(partner.id, me.admin) : [];
    const shippingPart = {
      shippingTotals: this.shippingOn(partner) ? {
        // المستحق = المرحّل لكشف الحساب بس
        due: r2(shipList.reduce((s, v) => s + (v.posted ? v.rawAmount : 0), 0)),
        // مسعّرة ولسه مااترحّلتش — بتستنى زرار الترحيل
        unposted: r2(shipList.reduce((s, v) => s + (!v.posted && v.priced ? v.rawAmount : 0), 0)),
        unpostedCount: shipList.filter((v) => !v.posted && v.priced).length,
        vehicles: shipList.filter((v) => v.approved).length,
        // موافق عليها ولسه ما اتكتبلهاش مبلغ
        needsAmount: shipList.filter((v) => v.approved && !v.priced).length,
        // أضافها صاحب الاسم وتستنى موافقة المالك
        pending: shipList.filter((v) => !v.approved).length,
      } : null,
      shipping: this.shippingForViewer(shipList, me),
    };

    if (partner.shareBasis === 'FIXED') {
      const [list, moves] = await Promise.all([this.fixedItems(partner), this.repo.capitalMovements(partner.id)]);
      await this.syncLedger(partner, list, undefined, shipList);
      return {
        ...shippingPart,
        partner: this.present(partner),
        totals: null,
        fixedTotals: {
          // رأس المال الحالي (الافتتاحي + الإضافات − النقص)
          capital: r2(partner.capital + moves.reduce((s, m) => s + m.amount, 0)),
          // المستحق = المرحّل لكشف الحساب بس
          due: r2(list.reduce((s, v) => s + (v.posted ? v.rawAmount : 0), 0)),
          // مسعّر ولسه مااترحّلش — بيستنى زرار الترحيل
          unposted: r2(list.reduce((s, v) => s + (!v.posted && v.amount != null ? v.rawAmount : 0), 0)),
          unpostedCount: list.filter((v) => !v.posted && v.amount != null).length,
          // الكمية المحسوبة فقط، حتى لا تظهر بطاقة كميات لا يقابلها مستحق
          qty: r2(list.reduce((s, v) => s + (v.amount == null ? 0 : v.qty), 0)),
          items: list.filter((v) => v.approved).length,
          // موافق عليها ولم يُحسب مستحقها (بدون مبلغ، أو نسبة على فاتورة دولار غير مسعّرة)
          needsAmount: list.filter((v) => v.approved && v.amount == null).length,
          // أضافها صاحب الاسم وتنتظر موافقة المالك
          pending: list.filter((v) => !v.approved).length,
        },
        supplierAccount,
        fixed: this.forViewer(list, me),
        vehicles: [],
      };
    }

    const [list, moves] = await Promise.all([
      this.vehicles(partner, true),
      this.repo.capitalMovements(partner.id),
    ]);
    const trucks = await this.trucks.compute(partner, moves);
    // نصيبه من كل فاتورة في حسابه — يتحدّث مع أي تعديل في الفواتير أو قوائم الأسعار
    await this.syncLedger(partner, undefined, trucks, shipList);
    // نجمع الخام ونقرّب مرة واحدة، حتى لا يختلف مجموع الصفوف عن الإجمالي بقروش
    const counted = list.filter((v) => v.rawShare !== null);
    const truckShare = trucks.reduce((s, t) => s + (t.computable ? t.rawShare : 0), 0);
    const totals = {
      // رأس المال الحالي (الافتتاحي + الإضافات − النقص)، وهو ما تعرضه البطاقة
      partnerCapital: r2(partner.capital + moves.reduce((s, m) => s + m.amount, 0)),
      openingCapital: partner.capital,
      // الإجمالي = نصيب الفواتير + نصيب العربيات
      share: r2(counted.reduce((s, v) => s + (v.rawShare ?? 0), 0) + truckShare),
      invoiceShare: r2(counted.reduce((s, v) => s + (v.rawShare ?? 0), 0)),
      truckShare: r2(truckShare),
      trucks: trucks.length,
      /** عربيات غير محسوبة (فاتورة دولار غير مسعّرة، أو أصبحت وهمية) */
      trucksNotComputed: trucks.filter((t) => !t.computable).length,
      profit: r2(counted.reduce((s, v) => s + (v.rawProfit ?? 0), 0)),
      capital: r2(list.reduce((s, v) => s + v.rawCapital, 0)),
      sales: r2(list.reduce((s, v) => s + (v.rawSales ?? 0), 0)),
      vehicles: list.length,
      /** فواتير بالدولار تحتاج سعر صرف قبل حسابها */
      needsRate: list.filter((v) => v.needsRate).length,
      /** فواتير فيها صنف بدون سعر — كلها خارج الإجماليات حتى تُسعَّر */
      needsPricing: list.filter((v) => v.needsPricing).length,
    };
    return {
      ...shippingPart,
      partner: this.present(partner),
      totals,
      fixedTotals: null,
      fixed: null,
      supplierAccount,
      // الجدول لا يحتاج تفاصيل الأصناف — تُجلب بالضغط على العربية
      vehicles: list.map(({ lines, rawProfit, rawShare, rawCapital, rawSales, rowId, ...rest }) => rest),
      trucks: trucks.map((t) => this.truckSummary(t)),
    };
  }

  // ------------------- العربيات (فواتير شراء، برأس المال) -------------------

  /** صف العربية في الجدول — من غير الأصناف والبيعات (بتتجاب بالضغط عليها). */
  private truckSummary(t: Awaited<ReturnType<SettlementTrucks['compute']>>[number]) {
    const { rowId, products, sales, saleShares, rawProfit, rawShare, ...rest } = t;
    return { ...rest, salesCount: saleShares.length };
  }

  /** فواتير شراء المورد للاختيار كعربيات. */
  async truckCandidates(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireCapitalBasis(partner);
    const rows = await this.repo.truckCandidates(this.supplierIds(partner), partner.id);
    return rows.map((inv) => {
      const goods = inv.items.filter((it) => !it.product.service);
      const m = inv.manifests[0];
      return {
        id: inv.uid,
        invoiceNo: inv.no,
        date: day(inv.date),
        supplierName: inv.party?.name ?? '',
        currency: inv.currency,
        vehicleNo: m?.vehicleNo ?? null,
        vehicleLabel: m?.vehicleLabel ?? null,
        manifestNo: m?.no ?? null,
        qty: r2(goods.reduce((s, it) => s + it.qty, 0)),
        // بعملة الفاتورة — الدولار بيتحوّل جنيه من دورة الدولار في حساب العربية
        value: r2(goods.reduce((s, it) => s + it.qty * it.price, 0)),
        selected: inv.partnerTrucks.length > 0,
      };
    });
  }

  async addTrucks(partnerUid: string, dto: SelectInvoicesDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireCapitalBasis(partner);
    const map = await this.repo.truckInvoiceIdsByUid(dto.invoiceIds, this.supplierIds(partner));
    const added = await this.repo.addTrucks(partner.id, [...map.values()]);
    await this.syncLedger(partner);
    return { ok: true, added, skipped: map.size - added };
  }

  async removeTruck(partnerUid: string, invoiceUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
    // حذف العربية بيحذف سطور نصيبها من حسابه (onDelete: Cascade)
    return this.repo.removeTruck(partner.id, invoiceId);
  }

  // ------------------------------ تصفية الشحن ------------------------------

  /** تصفية الشحن خيار إضافي مع أي طريقة (Partner.shippingEnabled). */
  private shippingOn(partner: { shippingEnabled: boolean }) {
    return partner.shippingEnabled;
  }

  private requireShipping(partner: PartnerRow) {
    if (!this.shippingOn(partner)) {
      throw new BadRequestException(`تصفية الشحن غير مفعلة لـ «${partner.name}». فعّلها من إعدادات التصفية.`);
    }
  }

  /** صاحب الاسم يرى المبلغ بس — ربح العربية حسابات المالك. */
  private shippingForViewer(list: Awaited<ReturnType<SettlementShipping['list']>>, me: Requester) {
    return list.map(({ rowId, postingRowId, rawAmount, ...rest }) => (me.admin ? rest : { ...rest, profit: null }));
  }

  /** «اختيار عربيات الشحن»: كل كشوف العربيات، ومعلّم على المختارة. */
  async shippingCandidates(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireShipping(partner);
    return this.shipping.candidates(partner.id, me.admin);
  }

  /** المالك يضيف موافقاً عليها، وصاحب الاسم يضيف فتستنى موافقة المالك (زي الأصناف). */
  async addShipping(partnerUid: string, dto: SelectManifestsDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireShipping(partner);
    const res = await this.shipping.add(partner.id, dto.manifestIds, me.admin);
    return { ok: true, ...res };
  }

  async removeShipping(partnerUid: string, manifestUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    if (!me.admin) throw new ForbiddenException('إزالة العربيات للمدير فقط');
    return this.shipping.remove(partner.id, manifestUid);
  }

  /** كتابة المبلغ النقدي للعربية (الموافقة)، أو تعديله من الأرشيف — للمدير. */
  async setShippingAmount(partnerUid: string, manifestUid: string, dto: ShippingAmountDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireShipping(partner);
    const { posted } = await this.shipping.setAmount(partner.id, manifestUid, Number(dto.amount));
    // عربية من الأرشيف: كشف الحساب والحركات بالمبلغ الجديد
    if (posted) await this.syncLedger(partner);
    return { ok: true };
  }

  /** تفاصيل عربية: أصنافها، واتباع منها إيه وفين، وفرق سعر الشراء. */
  async truck(partnerUid: string, invoiceUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const moves = await this.repo.capitalMovements(partner.id);
    const found = (await this.trucks.compute(partner, moves)).find((t) => t.id === invoiceUid);
    if (!found) throw new NotFoundException('هذه الفاتورة غير محددة في التصفية');
    const { rowId, saleShares, rawProfit, rawShare, ...rest } = found;
    return {
      ...rest,
      // نصيبه من كل فاتورة بيع — نفس سطور كشف الحساب
      saleShares: saleShares.map((g) => ({
        invoiceId: g.uid, invoiceNo: g.no, date: day(g.date), profit: r2(g.profit), share: r2(g.share),
      })),
    };
  }

  // ------------- التصفية الثابتة (أصناف من فواتير الشراء والبيع الخارجي) -------------

  /**
   * الأصناف المختارة للتصفية الثابتة — كل صف (مستند شراء، صنف):
   *   الكمية   = مجموع كميات الصنف في المستند
   *   القيمة   = Σ الكمية × سعر الشراء بالجنيه (أساس النسبة)
   *   المستحق = الكمية × المبلغ للوحدة، أو القيمة × النسبة
   * المستند فاتورة شراء، أو بيع خارجي (سعر الشراء فيه buyPrice من المورد).
   * مثال: 800 كرتونة فريدا والمبلغ 2 ج.م → 1,600.
   * الصنف اللي صاحب الاسم أضافه ولسه ماتوافقش عليه مابيتحسبش.
   */
  private async fixedItems(partner: PartnerRow) {
    const rows = await this.items.selected(partner.id);
    // مستند دولار سعره من دورة الدولار، وغير المسعّر بالكامل قيمته غير معروفة
    const usd = rows.some((r) => r.invoice?.currency === 'USD' || r.deal?.supplier.currency === 'USD');
    const fifo = usd ? await this.balances.usdFifo() : null;
    const invoiceFx = (inv: { id: number; currency: string }) => {
      if (inv.currency !== 'USD') return 1;
      const f = fifo?.byInvoice.get(inv.id);
      return f && f.unpricedUsd <= 1e-9 && f.rate > 0 ? f.rate : null;
    };
    // البيع الخارجي: سعر الصرف من دفعات الوكيل اللي قابلت حركة «شراء خارجي»
    const dealFx = (deal: { supplier: { currency: string }; transactions: { id: number }[] }) => {
      if (deal.supplier.currency !== 'USD') return 1;
      const legs = deal.transactions.map((t) => fifo?.byTx.get(t.id));
      if (!legs.length || legs.some((l) => !l || l.unpricedUsd > 1e-9)) return null;
      const priced = legs.reduce((s, l) => s + (l?.pricedUsd ?? 0), 0);
      return priced > 0 ? legs.reduce((s, l) => s + (l?.egp ?? 0), 0) / priced : null;
    };

    // أجزاء نفس الصنف من نفس المستند — كمية كل جزء والباقي بيتوزعوا مع بعض
    const partKey = (r: (typeof rows)[number]) => `${r.invoiceId ?? ''}:${r.dealId ?? ''}:${r.productId}`;
    const parts = new Map<string, typeof rows>();
    for (const r of rows) parts.set(partKey(r), [...(parts.get(partKey(r)) ?? []), r]);

    const list = rows.flatMap((r) => {
      let doc: {
        kind: DocKind; uid: string; no: string; date: Date; supplierName: string; currency: string;
        buyer: string | null; lines: { qty: number; price: number }[]; fx: number | null;
      };
      if (r.invoice) {
        const inv = r.invoice;
        doc = {
          kind: 'invoice', uid: inv.uid, no: inv.no, date: inv.date, supplierName: inv.party?.name ?? '',
          currency: inv.currency, buyer: inv.transactions[0]?.createdBy?.name ?? null,
          lines: inv.items.filter((it) => it.productId === r.productId), fx: invoiceFx(inv),
        };
      } else if (r.deal) {
        const d = r.deal;
        doc = {
          kind: 'deal', uid: d.uid, no: d.no, date: d.date, supplierName: d.supplier?.name ?? '',
          currency: d.supplier.currency, buyer: d.transactions.find((t) => t.createdBy)?.createdBy?.name ?? null,
          lines: d.items.filter((it) => it.productId === r.productId).map((it) => ({ qty: it.qty, price: it.buyPrice })),
          fx: dealFx(d),
        };
      } else {
        return [];
      }
      // كمية معينة من الصنف (مش شرط كله): القيمة بمتوسط سعره في المستند، وتعديل المستند
      // لكمية أقل من المختارة بيقصرها على اللي في المستند
      const docQty = doc.lines.reduce((s, it) => s + it.qty, 0);
      const docValue = doc.fx == null ? null : doc.lines.reduce((s, it) => s + it.qty * it.price, 0) * doc.fx;
      const split = splitQty(docQty, parts.get(partKey(r))!.map(splitRow));
      const qty = split.qty.get(r.id) ?? 0;
      const value = docValue == null ? null : docQty > 0 ? (docValue * qty) / docQty : 0;
      const live = !r.approved ? null
        : r.rate != null ? qty * r.rate
        : r.percent != null && value != null ? (value * r.percent) / 100
        : null;
      // المرحّل قيمه مثبّتة ساعة الترحيل (زي الفاتورة)، فتعديل المستند بعدها مابيغيّرهاش
      const posted = r.posting != null && r.postedAmount != null;
      const raw = posted ? r.postedAmount! : live;
      const shownQty = posted ? (r.postedQty ?? qty) : qty;
      const shownValue = posted
        ? (r.postedPrice != null ? r.postedPrice * shownQty : null)
        : value;
      return [{
        id: r.uid,
        rowId: r.id,
        kind: doc.kind,
        invoiceId: doc.uid,
        productId: r.product.uid,
        approved: r.approved,
        // اتكتب له مبلغ أو نسبة → جاهز للترحيل
        priced: r.approved && (r.rate != null || r.percent != null),
        // اترحّل لكشف الحساب → في الأرشيف، ومايترحّلش تاني
        posted,
        posting: r.posting ? { id: r.posting.uid, no: r.posting.no, date: r.posting.date } : null,
        postingRowId: r.postingId,
        /** سعر شراء الوحدة بالجنيه (للترحيل وجدوله) */
        unitPrice: shownValue != null && shownQty > 0 ? r2(shownValue / shownQty) : null,
        invoiceNo: doc.no,
        date: doc.date,
        supplierName: doc.supplierName,
        buyer: doc.buyer,
        currency: doc.currency,
        productName: r.product.name,
        unit: r.product.unit,
        qty: r2(shownQty),
        /** كمية الصنف في المستند كله — الكمية المختارة جزء منها أو كلها */
        docQty: r2(docQty),
        /** جزء من كمية المستند مش كلها */
        partial: docQty - shownQty > QTY_EPS,
        /** أقصى كمية لهذا الجزء: كمية المستند ناقص باقي الأجزاء */
        maxQty: r2(shownQty + split.left),
        value: shownValue == null ? null : r2(shownValue),
        rate: r.rate,
        percent: r.percent,
        amount: raw == null ? null : r2(raw),
        rawAmount: raw ?? 0,
      }];
    });
    return list.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  /** «فاتورة شراء #12» أو «بيع خارجي #7». */
  private docLabel(v: { kind: DocKind; invoiceNo: string }) {
    return `${v.kind === 'deal' ? 'بيع خارجي' : 'فاتورة شراء'} #${v.invoiceNo}`;
  }

  /**
   * صاحب الاسم يرى الرقم فقط: الكمية والمستحق، من غير قيمة الشراء ولا المبلغ
   * للوحدة ولا النسبة — دي حسابات المالك.
   */
  private forViewer(list: Awaited<ReturnType<SettlementService['fixedItems']>>, me: Requester) {
    return list.map(({ rawAmount, rowId, postingRowId, ...rest }) =>
      (me.admin ? rest : { ...rest, value: null, rate: null, percent: null, unitPrice: null }));
  }

  async fixedList(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireFixedBasis(partner);
    return this.forViewer(await this.fixedItems(partner), me);
  }

  private requireFixedBasis(partner: PartnerRow) {
    if (partner.shareBasis !== 'FIXED') {
      throw new BadRequestException(`طريقة تصفية «${partner.name}» ليست ثابتة`);
    }
  }

  /**
   * «اختيار الأصناف»: أسطر فواتير الشراء والبيع الخارجي اللي اسم صنفها فيه المكتوب،
   * في الفترة المحددة، متجمّعة بالمستند ومعاها مين سجّلها. كل صنف معاه الأجزاء
   * المختارة للاسم ده والباقي المتاح.
   */
  async searchItems(partnerUid: string, q: string, from: string | undefined, to: string | undefined, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireFixedBasis(partner);
    const words = normalizeAr(q ?? '').split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = (await this.items.purchaseLines(from ? utcDay(from) : undefined, to ? utcDay(to) : undefined))
      .filter((l) => {
        const name = normalizeAr(l.product.name);
        return words.every((w) => name.includes(w));
      });
    const invIds = [...new Set(lines.filter((l) => l.kind === 'invoice').map((l) => l.docId))];
    const dealIds = [...new Set(lines.filter((l) => l.kind === 'deal').map((l) => l.docId))];
    const marks = await this.items.marks(partner.id, invIds, dealIds);
    const mark = new Map<string, typeof marks>();
    for (const m of marks) {
      const k = m.dealId ? `deal:${m.dealId}:${m.productId}` : `invoice:${m.invoiceId}:${m.productId}`;
      mark.set(k, [...(mark.get(k) ?? []), m]);
    }

    const docs = new Map<string, {
      kind: DocKind; invoiceId: string; invoiceNo: string; date: Date; supplierName: string; buyer: string | null;
      items: Map<number, {
        productId: string; productName: string; unit: string | null; qty: number; marks: typeof marks;
      }>;
    }>();
    for (const l of lines) {
      const key = `${l.kind}:${l.docId}`;
      let doc = docs.get(key);
      if (!doc) {
        doc = {
          kind: l.kind, invoiceId: l.docUid, invoiceNo: l.no, date: l.date,
          supplierName: l.supplierName, buyer: l.buyer, items: new Map(),
        };
        docs.set(key, doc);
      }
      const it = doc.items.get(l.productId);
      if (it) { it.qty += l.qty; continue; }
      doc.items.set(l.productId, {
        productId: l.product.uid, productName: l.product.name, unit: l.product.unit,
        qty: l.qty, marks: mark.get(`${key}:${l.productId}`) ?? [],
      });
    }
    return [...docs.values()].map((doc) => ({
      ...doc,
      items: [...doc.items.values()].map(({ marks: picked, ...it }) => {
        const { qty, left } = splitQty(it.qty, picked.map(splitRow));
        return {
          ...it,
          qty: r2(it.qty),
          /** الباقي المتاح للاختيار */
          left: r2(left),
          /** الأجزاء المختارة لهذا الاسم، كل جزء بكميته */
          picks: picked.map((m) => ({
            id: m.uid, qty: r2(qty.get(m.id) ?? 0), approved: m.approved, posted: m.postingId != null && m.postedAmount != null,
          })),
        };
      }),
    }));
  }

  /** المالك يضيف موافقاً عليه، وصاحب الاسم يضيف فينتظر موافقة المالك. */
  async addItems(partnerUid: string, dto: SelectItemsDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireFixedBasis(partner);
    const keys = await this.items.resolve(dto.items);
    const added = await this.items.add(partner.id, keys, me.admin);
    await this.syncLedger(partner);
    return { ok: true, added, skipped: keys.length - added };
  }

  /**
   * كمية جزء من الصنف: أكبر من صفر ومش أكتر من المتاح له (المستند ناقص باقي الأجزاء).
   * فاضية = كل المتاح، ولو هو المستند كله ترجع null فتفضل ماشية معاه.
   */
  private checkQty(qty: number | null | undefined, item: { maxQty: number; docQty: number }) {
    const whole = Math.abs(item.maxQty - item.docQty) <= QTY_EPS;
    if (qty == null) return whole ? null : item.maxQty;
    if (!(qty > 0)) throw new BadRequestException('الكمية يجب أن تكون أكبر من صفر');
    if (qty > item.maxQty + QTY_EPS) {
      throw new BadRequestException(`الكمية أكبر من المتاح من الصنف في المستند (${item.maxQty})`);
    }
    return whole && Math.abs(qty - item.docQty) <= QTY_EPS ? null : qty;
  }

  /** تعديل كمية جزء من صنف — للمالك فقط، وقبل الترحيل. الفرق يرجع للباقي المتاح. */
  async setItemQty(partnerUid: string, itemUid: string, qty: number | null | undefined, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireFixedBasis(partner);
    if (!me.admin) throw new ForbiddenException('تعديل الكمية للمدير فقط');
    const row = await this.items.byUid(partner.id, itemUid);
    if (row.postingId) throw new BadRequestException('الصنف مرحّل لكشف الحساب. عدّله من الأرشيف');
    const item = (await this.fixedItems(partner)).find((v) => v.rowId === row.id);
    if (!item) throw new NotFoundException('هذا الصنف غير محدد في التصفية');
    await this.items.setQty(row.id, this.checkQty(qty, item));
    const list = await this.fixedItems(partner);
    await this.syncLedger(partner, list);
    return this.forViewer(list.filter((v) => v.rowId === row.id), me)[0];
  }

  /** إزالة صنف — للمالك فقط. صاحب الاسم يضيف أصنافاً فقط. */
  async removeItem(partnerUid: string, itemUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    if (!me.admin) throw new ForbiddenException('إزالة الأصناف للمدير فقط');
    const row = await this.items.byUid(partner.id, itemUid);
    if (row.postingId) throw new BadRequestException('الصنف مرحّل لكشف الحساب. احذف الترحيل أولاً');
    // حركة المستحق في حسابه بتتمسح معاه (onDelete Cascade)
    await this.items.remove(row.id);
    return { ok: true };
  }

  /**
   * كتابة المبلغ للوحدة أو النسبة على صنف مختار — واحد منهم، وكتابته هي
   * الموافقة لو صاحب الاسم هو اللي أضافه، وبعدها الصنف بيروح الأرشيف.
   */
  async setItemRate(partnerUid: string, itemUid: string, dto: FixedRateDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireFixedBasis(partner);
    const data = this.checkRate(dto);
    const row = await this.items.byUid(partner.id, itemUid);
    if (row.postingId) throw new BadRequestException('الصنف مرحّل لكشف الحساب. عدّله من الأرشيف');
    await this.items.update(row.id, { ...data, approved: true });
    const list = await this.fixedItems(partner);
    await this.syncLedger(partner, list);
    const found = this.forViewer(list.filter((v) => v.id === row.uid), me)[0];
    if (!found) throw new NotFoundException('هذا الصنف غير محدد في التصفية');
    return found;
  }

  /** المبلغ للوحدة أو النسبة — واحد بس منهم. */
  private checkRate(dto: FixedRateDto): { rate: number | null; percent: number | null } {
    if (dto.percent != null) {
      if (!(dto.percent > 0) || dto.percent > 100) {
        throw new BadRequestException('النسبة يجب أن تكون أكبر من صفر وحتى 100%');
      }
      return { rate: null, percent: dto.percent };
    }
    if (!(Number(dto.rate) > 0)) throw new BadRequestException('المبلغ للوحدة يجب أن يكون أكبر من صفر');
    return { rate: Number(dto.rate), percent: null };
  }

  /**
   * تعديل صنف من الأرشيف — للمدير فقط: كميته والمبلغ للوحدة أو النسبة. الترحيل نفسه (رقمه
   * وتاريخه) يفضل زي ما هو، وكشف الحساب والحركات بتتحدّث بالمستحق الجديد. سعر الشراء
   * يفضل المثبّت ساعة الترحيل.
   */
  async editPosted(partnerUid: string, itemUid: string, dto: PostedItemDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireFixedBasis(partner);
    if (!me.admin) throw new ForbiddenException('تعديل الأرشيف للمدير فقط');
    const rate = this.checkRate(dto);
    const row = await this.items.byUid(partner.id, itemUid);
    const item = (await this.fixedItems(partner)).find((v) => v.rowId === row.id);
    if (!item?.posted) throw new BadRequestException('الصنف غير مرحّل. عدّله من «الأصناف»');
    const qty = this.checkQty(dto.qty, item);
    const postedQty = qty ?? item.maxQty;
    if (rate.percent != null && row.postedPrice == null) {
      throw new BadRequestException('سعر شراء الصنف غير معروف، فلا يمكن حساب النسبة. اكتب مبلغاً للوحدة');
    }
    const postedAmount = r2(rate.rate != null ? postedQty * rate.rate : (postedQty * row.postedPrice! * rate.percent!) / 100);
    if (!(postedAmount > 0)) throw new BadRequestException('المستحق يجب أن يكون أكبر من صفر');
    await this.items.updatePosted(row.id, { qty, ...rate, postedQty, postedAmount });
    const list = await this.fixedItems(partner);
    await this.syncLedger(partner, list);
    await this.syncCapitalAfterFixed();
    return this.forViewer(list.filter((v) => v.rowId === row.id), me)[0];
  }

  // ------------------------------- الترحيل -------------------------------

  /**
   * ترحيل لكشف الحساب — للمدير فقط: كل الأصناف المسعّرة اللي لسه مااترحّلتش بتتسجل
   * مرة واحدة كأنها قيمة فاتورة (سطر واحد في الكشف)، وقيمها بتتثبّت، وبتروح الأرشيف.
   * الصنف المرحّل مايترحّلش تاني إلا لو الترحيل اتحذف، وتعديله من الأرشيف (editPosted).
   */
  async postItems(partnerUid: string, dto: { date?: string; note?: string }, me: Requester) {
    const partner = await this.access(partnerUid, me);
    if (partner.shareBasis !== 'FIXED' && !this.shippingOn(partner)) this.requireFixedBasis(partner);
    // الأصناف (تصفية ثابتة) وعربيات الشحن (لو مفعّلة) بيترحّلوا مع بعض في ترحيل واحد
    const ready = partner.shareBasis === 'FIXED'
      ? (await this.fixedItems(partner)).filter((v) => !v.posted && v.amount != null && v.rawAmount > 0)
      : [];
    const readyShip = this.shippingOn(partner)
      ? (await this.shipping.list(partner.id, false)).filter((v) => !v.posted && v.priced && v.rawAmount > 0)
      : [];
    if (!ready.length && !readyShip.length) throw new BadRequestException('لا توجد أصناف أو عربيات مسعّرة غير مرحّلة');
    const posting = await this.items.createPosting(
      partner.id,
      {
        date: dto.date ? utcDay(dto.date) : utcDay(new Date().toISOString()),
        note: dto.note || null,
        createdById: me.intId,
      },
      ready.map((v) => ({ id: v.rowId, qty: v.qty, price: v.unitPrice, amount: r2(v.rawAmount) })),
      readyShip.map((v) => ({ id: v.rowId, amount: r2(v.rawAmount) })),
    );
    await this.syncLedger(partner);
    if (ready.length) await this.syncCapitalAfterFixed();
    const amount = ready.reduce((s, v) => s + v.rawAmount, 0) + readyShip.reduce((s, v) => s + v.rawAmount, 0);
    return { ok: true, id: posting.uid, no: posting.no, count: ready.length + readyShip.length, amount: r2(amount) };
  }

  /** حذف ترحيل — للمدير فقط. أصنافه ترجع غير مرحّلة وتطلع من الكشف والحساب. */
  async deletePosting(partnerUid: string, postingUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const posting = await this.items.postingByUid(partner.id, postingUid);
    await this.items.deletePosting(posting.id);
    await this.syncLedger(partner);
    await this.syncCapitalAfterFixed();
    return { ok: true };
  }

  /**
   * مستحق التصفية الثابتة المرحّل بيتخصم من ربح عربيات التصفية برأس المال على نفس الصنف
   * (settlement-trucks)، فحساباتهم بتتبني تاني بعد الترحيل أو حذفه.
   */
  private async syncCapitalAfterFixed() {
    for (const p of await this.repo.capitalPartnersWithTrucks()) {
      await this.syncLedger(await this.repo.partnerByUid(p.uid));
    }
  }

  /**
   * تفاصيل ترحيل زي الفاتورة: الأصناف بكمياتها وسعر الشراء والفرق (المبلغ للوحدة أو
   * النسبة) والمستحق. صاحب الاسم يرى الكمية والمستحق فقط.
   */
  async postingDetail(partnerUid: string, postingUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const posting = await this.items.postingByUid(partner.id, postingUid);
    const list = partner.shareBasis === 'FIXED'
      ? (await this.fixedItems(partner)).filter((v) => v.postingRowId === posting.id)
      : [];
    const ship = (await this.shipping.list(partner.id, me.admin)).filter((v) => v.postingRowId === posting.id);
    return {
      id: posting.uid,
      no: posting.no,
      date: posting.date,
      note: posting.note,
      total: r2(list.reduce((s, v) => s + v.rawAmount, 0) + ship.reduce((s, v) => s + v.rawAmount, 0)),
      items: this.forViewer(list, me),
      /** عربيات الشحن في الترحيل ده */
      vehicles: this.shippingForViewer(ship, me),
    };
  }

  // --------------------------- حركات رأس المال ---------------------------

  /** رأس المال الحالي = الافتتاحي + مجموع الإضافات والنقص. */
  async capital(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const rows = await this.repo.capitalMovements(partner.id);
    const movements = rows.reduce((s, m) => s + m.amount, 0);
    return {
      opening: partner.capital,
      movements: r2(movements),
      current: r2(partner.capital + movements),
      entries: rows.map((m) => ({
        id: m.uid,
        date: m.date,
        amount: m.amount,
        note: m.note,
        createdByName: m.createdBy?.name ?? null,
        createdAt: m.createdAt,
      })),
    };
  }

  /**
   * إضافة أو نقص رأس مال على القديم — للمدير فقط. الحركة يا إما
   * من خزنة (الفلوس بتدخل أو تخرج فعلاً)، يا إما «تسوية» على حسابه من غير خزنة
   * (`settle`) — والاتنين في حسابه وكشفه (شوف syncLedger).
   */
  async addCapitalMovement(
    partnerUid: string,
    dto: { date: string; amount: number; note?: string; treasuryId?: string; settle?: boolean },
    me: Requester,
  ) {
    const partner = await this.access(partnerUid, me);
    if (!dto.amount) throw new BadRequestException('اكتب مبلغ الإضافة أو النقص');
    const treasuryId = dto.settle ? null : await this.moneyTreasury(dto.treasuryId);
    await this.ledger.createCapitalMovement({
      partnerId: partner.id,
      date: utcDay(dto.date),
      amount: dto.amount,
      note: dto.note || null,
      createdById: me.intId,
      treasuryId,
    });
    await this.syncLedger(partner);
    return this.capital(partnerUid, me);
  }

  /**
   * خزنة حركة الفلوس (بالطريقتين): الفلوس اللي بياخدها أو بيجيبها لازم تخرج أو تدخل
   * من خزنة بالجنيه — إلا إضافة أو نقص رأس المال، ممكن تبقى تسوية (`settle`).
   */
  private async moneyTreasury(treasuryUid?: string) {
    if (!treasuryUid) throw new BadRequestException('اختر الخزنة أو التسوية');
    return this.ledger.egpTreasuryId(treasuryUid);
  }

  async deleteCapitalMovement(partnerUid: string, uid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const row = await this.repo.capitalMovementByUid(partner.id, uid);
    // حركة الخزنة والحساب بتتمسح معاها (onDelete Cascade)
    await this.repo.deleteCapitalMovement(row.id);
    return this.capital(partnerUid, me);
  }

  // ------------------------------- الدفعات -------------------------------

  /** الدفعات التي تسلّمها الاسم من مستحقه، بإجماليها. */
  async payments(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const rows = await this.repo.payments(partner.id);
    return {
      total: r2(rows.reduce((s, p) => s + p.amount, 0)),
      entries: rows.map((p) => ({
        id: p.uid,
        date: p.date,
        amount: p.amount,
        note: p.note,
        createdByName: p.createdBy?.name ?? null,
        createdAt: p.createdAt,
      })),
    };
  }

  /** تسجيل سحب للاسم — للمدير فقط. يخرج من خزنة ويتسجل عليه في حسابه. */
  async addPayment(
    partnerUid: string,
    dto: { date: string; amount: number; note?: string; treasuryId?: string },
    me: Requester,
  ) {
    const partner = await this.access(partnerUid, me);
    if (!(dto.amount > 0)) throw new BadRequestException('اكتب مبلغ الدفعة');
    const treasuryId = await this.moneyTreasury(dto.treasuryId);
    await this.ledger.createPayment({
      partnerId: partner.id,
      date: utcDay(dto.date),
      amount: dto.amount,
      note: dto.note || null,
      createdById: me.intId,
      treasuryId,
    });
    await this.syncLedger(partner);
    return this.payments(partnerUid, me);
  }

  async deletePayment(partnerUid: string, uid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const row = await this.repo.paymentByUid(partner.id, uid);
    await this.repo.deletePayment(row.id);
    return this.payments(partnerUid, me);
  }

  // ----------------------------- كشف الحساب -----------------------------

  /**
   * كشف حساب الشريك: سطر لكل فاتورة مصفّاة بمستحقه منها ومن أين جاء، مع رصيد
   * تراكمي. برأس المال المصدر هو نصيبه من صافي الربح، وبالتصفية الثابتة هو
   * الكمية × المبلغ للوحدة.
   */
  async statement(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    return this.buildStatement(partner, me);
  }

  /**
   * الكشف نفسه. في التصفية الثابتة رأس المال (الافتتاحي والإضافات والنقص) سطور له
   * في الكشف كمان، فالرصيد = رأس المال + المستحق − المسحوب — وده نفس رصيد حسابه
   * في البرنامج (syncLedger). برأس المال رأس المال أساس النسبة بس، فالرصيد = المستحق − المدفوع.
   */
  //
  // التصفية الثابتة سطورها ثلاثة أنواع: تصفية (مستحق صنف)، مدفوعات (رأس مال دفعه)،
  // وسحب (سحب أو نقص من رأس المال). صاحب الاسم يرى رقم التصفية فقط من غير الحسبة.
  private async buildStatement(partner: PartnerRow, me: Requester) {
    const fixed = partner.shareBasis === 'FIXED';
    let rows: {
      date: Date; label: string; source: string; amount: number;
      kind: 'CAPITAL' | 'DUE' | 'PAYMENT'; id?: string;
      /** سطر من حركات رأس المال (حذفه من رأس المال، مش من الدفعات) */
      capital?: boolean;
      /** سطر ترحيل (بالضغط عليه تظهر أصنافه) */
      posting?: boolean;
    }[];
    // تصفية الشحن (خيار إضافي): عربياتها المرحّلة بتدخل نفس سطور الترحيل مع الأصناف
    const shipList = this.shippingOn(partner) ? await this.shipping.list(partner.id, false) : [];
    // سطر واحد لكل ترحيل بإجمالي أصنافه وعربياته — زي قيمة فاتورة، وبالضغط عليه تظهر التفاصيل
    const groups = new Map<string, { no: number; date: Date; amount: number; items: number; vehicles: number }>();
    const addToGroup = (p: { id: string; no: number; date: Date }, amount: number, kind: 'items' | 'vehicles') => {
      const g = groups.get(p.id) ?? { no: p.no, date: p.date, amount: 0, items: 0, vehicles: 0 };
      g.amount += amount;
      g[kind] += 1;
      groups.set(p.id, g);
    };
    if (fixed) {
      const list = await this.fixedItems(partner);
      await this.syncLedger(partner, list, undefined, shipList);
      for (const v of list) if (v.posted && v.posting) addToGroup(v.posting, v.rawAmount, 'items');
      rows = [];
    } else {
      const list = await this.vehicles(partner, true);
      const trucks = await this.trucks.compute(partner, await this.repo.capitalMovements(partner.id));
      await this.syncLedger(partner, undefined, trucks, shipList);
      // العربية: سطر لكل فاتورة بيع اتصرف فيها منها (نفس سطور حسابه)
      const truckRows = trucks.filter((t) => t.computable).flatMap((t) => t.saleShares
        .filter((g) => r2(g.share) !== 0)
        .map((g) => ({
          date: g.date,
          label: t.vehicleNo ? `عربية ${t.vehicleNo}` : `عربية فاتورة شراء #${t.invoiceNo}`,
          source: `فاتورة بيع #${g.no}: صافي ربح ${r2(g.profit)} × ${t.percent}%`,
          amount: g.share,
          kind: 'DUE' as const,
        })));
      // الفاتورة غير المحسوبة (صنف بدون سعر، أو لا صنف مسعّر فيها) لا تُنتج
      // حركة — سطر بصفر يملأ الكشف بما لا معنى له، والتنبيه الأحمر في تاب
      // التصفية هو موضعه
      rows = list
        .filter((v) => v.rawShare !== null && v.rawCapital > 0)
        .map((v) => ({
          date: v.date,
          label: v.vehicleNo ? `عربية ${v.vehicleNo}` : `فاتورة #${v.invoiceNo}`,
          source: `صافي ربح ${r2(v.rawProfit ?? 0)} × ${v.percent}%${v.clientName ? ` — ${v.clientName}` : ''}`,
          amount: v.rawShare ?? 0,
          kind: 'DUE' as const,
        }));
      rows.push(...truckRows);
    }
    for (const v of shipList) if (v.posted && v.posting) addToGroup(v.posting, v.rawAmount, 'vehicles');
    for (const [id, g] of groups) {
      rows.push({
        date: g.date,
        label: `تصفية — ترحيل #${g.no}`,
        source: [g.items ? `${g.items} صنف` : '', g.vehicles ? `${g.vehicles} عربية شحن` : ''].filter(Boolean).join(' · '),
        amount: g.amount,
        kind: 'DUE' as const,
        id,
        posting: true,
      });
    }

    const dues =rows.reduce((s, r) => s + r.amount, 0);

    const moves = await this.repo.capitalMovements(partner.id);
    // الإضافة لرأس المال «مدفوعات» دفعها، والنقص «سحب» زي السحب العادي (بالطريقتين)
    const paidIn = partner.capital + moves.reduce((s, m) => s + Math.max(m.amount, 0), 0);
    const capitalOut = moves.reduce((s, m) => s + Math.max(-m.amount, 0), 0);
    {
      for (const m of moves) {
        rows.push({
          date: m.date,
          label: m.amount < 0 ? 'سحب' : 'مدفوعات',
          source: `${m.note || (m.amount < 0 ? 'نقص من رأس المال' : 'إضافة لرأس المال')}${m.treasuryId == null ? ' — تسوية' : ''}`,
          amount: m.amount,
          kind: m.amount < 0 ? 'PAYMENT' : 'CAPITAL',
          id: m.uid,
          capital: true,
        });
      }
    }

    // الدفعات تنزل بالسالب فيبان المتبقي في نفس الكشف
    const paymentRows = await this.repo.payments(partner.id);
    for (const p of paymentRows) {
      rows.push({
        date: p.date,
        label: 'سحب',
        source: p.note || (p.createdBy?.name ? `سجّلها ${p.createdBy.name}` : 'دفعة مستلمة'),
        amount: -p.amount,
        kind: 'PAYMENT',
        id: p.uid,
      });
    }
    const paid = paymentRows.reduce((s, p) => s + p.amount, 0) + capitalOut;

    // في نفس اليوم: المدفوعات ثم التصفية ثم السحب، فالرصيد يقرأ صحيحاً
    const order = { CAPITAL: 0, DUE: 1, PAYMENT: 2 };
    rows.sort((a, b) => (a.date.getTime() - b.date.getTime()) || order[a.kind] - order[b.kind]);
    // رأس المال الافتتاحي أول سطر في الكشف دايماً
    if (partner.capital) {
      rows.unshift({
        date: partner.createdAt, label: 'مدفوعات', source: 'رأس المال الافتتاحي',
        amount: partner.capital, kind: 'CAPITAL',
      });
    }
    let running = 0;
    const entries = rows.map((r) => {
      running += r.amount;
      return {
        id: r.id ?? null,
        kind: r.kind,
        capital: !!r.capital,
        posting: !!r.posting,
        date: r.date,
        label: r.label,
        source: r.source,
        amount: r2(r.amount),
        balance: r2(running),
      };
    });

    return {
      partner: this.present(partner),
      /** المدفوعات (رأس المال الافتتاحي + الإضافات) */
      capital: r2(paidIn),
      /** إجمالي التصفية (المستحق) من الأصناف أو الفواتير المحسوبة */
      dues: r2(dues),
      /** إجمالي السحب (السحب + النقص من رأس المال) */
      paid: r2(paid),
      /** الرصيد له = المدفوعات + التصفية − السحب — نفس رصيد حسابه في البرنامج */
      total: r2(paidIn + dues - paid),
      entries,
    };
  }

  /**
   * تقرير التصفيات: كل اسم برأس ماله ومستحقه وما سحبه ورصيده — نفس أرقام كشف حسابه.
   * للمدير فقط.
   */
  async report() {
    const partners = await this.repo.partners();
    const rows: {
      id: string; name: string; shareBasis: string; active: boolean;
      capital: number; dues: number; paid: number; balance: number;
    }[] = [];
    for (const p of partners) {
      const partner = await this.repo.partnerByUid(p.uid);
      const s = await this.buildStatement(partner, { admin: true, intId: 0 } as Requester);
      rows.push({
        id: partner.uid,
        name: partner.name,
        shareBasis: partner.shareBasis,
        active: partner.active,
        capital: s.capital,
        dues: s.dues,
        paid: s.paid,
        balance: s.total,
      });
    }
    return {
      rows,
      totals: {
        capital: r2(rows.reduce((a, r) => a + r.capital, 0)),
        dues: r2(rows.reduce((a, r) => a + r.dues, 0)),
        paid: r2(rows.reduce((a, r) => a + r.paid, 0)),
        balance: r2(rows.reduce((a, r) => a + r.balance, 0)),
      },
    };
  }

  // ------------------------ حساب الاسم في البرنامج ------------------------

  /**
   * التصفية جوه حسابات البرنامج (بالطريقتين): للاسم حساب (Party role = PARTNER) فيه
   *   رأس المال الافتتاحي  → رصيد افتتاحي له
   *   إضافة / نقص رأس مال  → له / عليه، ودخول / خروج من الخزنة المختارة (أو تسوية)
   *   سحب (دفعة)           → عليه، وخروج من الخزنة
   *   ثابتة: مستحق صنف موافق عليه → له (بدون خزنة)، وعلى تكلفة الصنف
   *   برأس المال: نصيبه من صافي ربح فاتورة → له (أو عليه لو خسارة)، ويتخصم من صافي الربح
   * الحركات بتتبني من بيانات التصفية بعد أي تعديل وعند فتح التصفية، فتعديل الفاتورة
   * نفسها بيوصل للحساب أول ما التصفية أو التقارير تتفتح.
   */
  async syncLedger(
    partner: PartnerRow,
    items?: Awaited<ReturnType<SettlementService['fixedItems']>>,
    computedTrucks?: Awaited<ReturnType<SettlementTrucks['compute']>>,
    computedShipping?: Awaited<ReturnType<SettlementShipping['list']>>,
  ) {
    const fixed = partner.shareBasis === 'FIXED';
    const capital = partner.shareBasis === 'CAPITAL';
    const ship = this.shippingOn(partner);
    const partyId = await this.ledger.ensureParty(partner);
    const [list, vehicles, moves, payments, shipping] = await Promise.all([
      fixed ? (items ?? this.fixedItems(partner)) : Promise.resolve([]),
      capital ? this.vehicles(partner, true) : Promise.resolve([]),
      this.ledger.capitalRows(partner.id),
      this.ledger.paymentRows(partner.id),
      ship ? (computedShipping ?? this.shipping.list(partner.id, false)) : Promise.resolve([]),
    ]);
    // العربيات برأس المال بس — حركات رأس المال من نفس الجدول (capitalMovements)
    const trucks = !capital ? [] : (computedTrucks ?? await this.trucks.compute(partner, await this.repo.capitalMovements(partner.id)));
    const rows: LedgerRow[] = [];
    const base = { debit: 0, credit: 0, cashIn: 0, cashOut: 0, expAmt: 0 };
    for (const m of moves) {
      if (!m.amount) continue;
      const a = r2(Math.abs(m.amount));
      const cash = m.treasuryId != null;
      rows.push({
        ...base,
        partnerCapitalId: m.id,
        type: LEDGER_TYPES.capital,
        date: m.date,
        treasuryId: m.treasuryId,
        ...(m.amount > 0 ? { credit: a, cashIn: cash ? a : 0 } : { debit: a, cashOut: cash ? a : 0 }),
        note: `${m.note || `${m.amount > 0 ? 'إضافة لرأس مال' : 'نقص من رأس مال'} ${partner.name}`}${cash ? '' : ' — تسوية'}`,
        createdById: m.createdById,
      });
    }
    for (const p of payments) {
      if (!(p.amount > 0)) continue;
      const a = r2(p.amount);
      rows.push({
        ...base,
        partnerPaymentId: p.id,
        type: LEDGER_TYPES.payment,
        date: p.date,
        treasuryId: p.treasuryId,
        debit: a,
        cashOut: p.treasuryId != null ? a : 0,
        note: p.note || `سحب ${partner.name}`,
        createdById: p.createdById,
      });
    }
    // المستحق بيدخل حسابه مع الترحيل بس، بقيمته المثبّتة
    for (const v of list) {
      const a = r2(v.rawAmount);
      if (!v.posted || v.amount == null || !(a > 0)) continue;
      rows.push({
        ...base,
        partnerItemId: v.rowId,
        type: LEDGER_TYPES.due,
        date: v.date,
        treasuryId: null,
        credit: a,
        expAmt: a,
        note: `${v.productName} — ${this.docLabel(v)}: ${v.rate != null
          ? `${r2(v.qty)} × ${v.rate} ج.م` : `${v.percent}% من ${r2(v.value ?? 0)} ج.م`}`,
        createdById: null,
      });
    }
    // نفس شرط سطر الكشف: الفاتورة غير المحسوبة مالهاش حركة
    for (const v of vehicles) {
      if (v.rowId == null || v.rawShare === null || !(v.rawCapital > 0)) continue;
      const a = r2(Math.abs(v.rawShare));
      if (!a) continue;
      rows.push({
        ...base,
        partnerVehicleId: v.rowId,
        type: LEDGER_TYPES.share,
        date: v.date,
        treasuryId: null,
        ...(v.rawShare > 0 ? { credit: a } : { debit: a }),
        note: `${v.vehicleNo ? `عربية ${v.vehicleNo}` : `فاتورة #${v.invoiceNo}`}: صافي ربح ${r2(v.rawProfit ?? 0)} × ${v.percent}%`,
        createdById: null,
      });
    }
    // العربية: سطر لكل فاتورة بيع اتصرف فيها منها، بتاريخ البيع
    for (const t of trucks) {
      if (!t.computable) continue;
      const label = t.vehicleNo ? `عربية ${t.vehicleNo}` : `عربية فاتورة شراء #${t.invoiceNo}`;
      for (const g of t.saleShares) {
        const a = r2(Math.abs(g.share));
        if (!a) continue;
        rows.push({
          ...base,
          partnerTruckId: t.rowId,
          partnerTruckSaleId: g.saleId,
          type: LEDGER_TYPES.share,
          date: g.date,
          treasuryId: null,
          ...(g.share > 0 ? { credit: a } : { debit: a }),
          note: `${label} — فاتورة بيع #${g.no}: صافي ربح ${r2(g.profit)} × ${t.percent}%`,
          createdById: null,
        });
      }
    }
    // تصفية الشحن: مبلغ العربية بيدخل حسابه مع الترحيل بس، بقيمته المثبّتة — له، ويتخصم من
    // صافي الأرباح والخسائر (نوع «نصيب تصفية»)
    for (const v of shipping) {
      const a = r2(v.rawAmount);
      if (!v.posted || !(a > 0)) continue;
      rows.push({
        ...base,
        partnerManifestId: v.rowId,
        type: LEDGER_TYPES.share,
        date: new Date(v.date),
        treasuryId: null,
        credit: a,
        note: `شحن — عربية ${v.vehicleNo || v.vehicleLabel || `كشف #${v.no}`}${v.clientName ? ` — ${v.clientName}` : ''}`,
        createdById: null,
      });
    }
    await this.ledger.apply(partyId, rows);
  }

  /** كل أسماء التصفية — قبل التقارير عشان تعديلات الفواتير توصل لحساباتهم. */
  async syncAllFixed() {
    for (const p of await this.ledger.allPartners()) {
      await this.syncLedger(await this.repo.partnerByUid(p.uid));
    }
  }

  /** تفاصيل عربية: الأصناف وسعر شراء كل صنف وجاي منين. */
  async vehicle(partnerUid: string, invoiceUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const list = await this.vehicles(partner, true);
    const found = list.find((v) => v.id === invoiceUid);
    if (!found) throw new NotFoundException('هذه العربية غير محددة في التصفية');
    const { rawProfit, rawShare, rawCapital, rawSales, rowId, ...rest } = found;
    return rest;
  }

  /**
   * فواتير البيع المرشّحة للتصفية برأس المال، ومعلّم على الداخلة فيها.
   * التصفية الثابتة بتختار أصناف من فواتير الشراء (searchItems / addItems).
   */
  async candidates(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireCapitalBasis(partner);
    const list = await this.vehicles(partner, false);
    return list.map(({ lines, rawProfit, rawShare, rawCapital, rawSales, rowId, ...rest }) => rest);
  }

  private requireCapitalBasis(partner: PartnerRow) {
    if (partner.shareBasis !== 'CAPITAL') {
      throw new BadRequestException(`طريقة تصفية «${partner.name}» ليست برأس المال`);
    }
  }

  async selectInvoices(partnerUid: string, dto: SelectInvoicesDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireCapitalBasis(partner);
    const { ids } = await this.scopeProducts(partner);
    const map = await this.repo.sellableInvoiceIdsByUid(dto.invoiceIds, ids);
    const added = await this.repo.selectInvoices(partner.id, [...map.values()]);
    return { ok: true, added, skipped: map.size - added };
  }

  /** «كل الفواتير مرة واحدة» — بتعلّم على كل مرشّح موجود دلوقتي. */
  async selectAll(partnerUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    this.requireCapitalBasis(partner);
    const { ids } = await this.scopeProducts(partner);
    const invoices = await this.repo.saleInvoices(ids);
    if (!invoices.length) return { ok: true, added: 0, skipped: 0 };
    const added = await this.repo.selectInvoices(partner.id, invoices.map((i) => i.id));
    return { ok: true, added, skipped: invoices.length - added };
  }

  async unselectInvoice(partnerUid: string, invoiceUid: string, me: Requester) {
    const partner = await this.access(partnerUid, me);
    const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
    return this.repo.unselectInvoice(partner.id, invoiceId);
  }

  async updateVehicle(partnerUid: string, invoiceUid: string, dto: UpdatePartnerVehicleDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    // عدد الكراتين ومصروف التشغيل من حساب رأس المال وحده
    if (partner.shareBasis !== 'CAPITAL') {
      throw new BadRequestException(`طريقة تصفية «${partner.name}» ليست برأس المال`);
    }
    const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
    await this.repo.updateVehicle(partner.id, invoiceId, {
      ...(dto.cartons !== undefined ? { cartons: dto.cartons } : {}),
      ...(dto.note !== undefined ? { note: dto.note || null } : {}),
    });
    return this.vehicle(partnerUid, invoiceUid, me);
  }

  /**
   * فرض فترة على صنف في فاتورة. متربوط بـ (فاتورة، صنف) مش بسطر الفاتورة،
   * فبيعيش بعد أي تعديل على الفاتورة. وبما إنه خاصية البضاعة نفسها، كل
   * التصفيات اللي العربية دي داخلة فيها بتقرا نفس الفترة.
   */
  async setItemWeek(partnerUid: string, invoiceUid: string, dto: SetItemWeekDto, me: Requester) {
    const partner = await this.access(partnerUid, me);
    if (!this.usesPriceLists(partner)) {
      throw new BadRequestException(
        `لا يوجد مورد محدد لـ «${partner.name}»، لذلك لا توجد فترات تُحدد للأصناف.`,
      );
    }
    const ids = this.requireSuppliersForLists(partner);
    const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
    const productId = (await this.repo.productIdsByUid([dto.productId])).get(dto.productId)!;
    let listId: number | null = null;
    if (dto.priceListId) {
      const lists = await this.repo.priceLists(ids);
      const target = lists.find((l) => l.uid === dto.priceListId);
      if (!target) throw new NotFoundException('قائمة الأسعار غير موجودة لموردي هذا الاسم');
      listId = target.id;
    }
    return this.repo.setItemWeek(invoiceId, productId, listId);
  }

  // --------------------------- حساب المورد والإيداعات ---------------------------

  /**
   * الإيداعات عند المورد رصيد عام بيتخصم منه فواتيره، فالرصيد = الإيداعات − الفواتير.
   *
   * بيظهر للاسم المربوط بمورد واحد بس — مع أكتر من مورد الطرح مالوش معنى،
   * ومن غير مورد مفيش حساب أصلاً. جنبه `ledgerBalance` = رصيد الطرف الكامل من
   * BalancesService، عشان الفرق يبان بدل ما يتخبّى.
   */
  async supplierAccount(partner: PartnerRow) {
    if (partner.suppliers.length !== 1) return null;
    const supplier = partner.suppliers[0].supplier;
    const [deposits, invoices, ledgerBalance] = await Promise.all([
      this.repo.deposits(supplier.id),
      this.repo.supplierInvoices(supplier.id),
      this.balances.partyBalance(supplier.id),
    ]);

    const depositsTotal = deposits.reduce((s, d) => s + d.usdAmount, 0);
    const invoiceRows = invoices.map((inv) => {
      const total = inv.items.reduce((s, it) => s + it.qty * it.price, 0);
      return {
        id: inv.uid,
        no: inv.no,
        date: inv.date,
        net: r2(total - (inv.discount || 0)),
        currency: inv.currency,
        exchangeRate: inv.exchangeRate,
      };
    });
    // الإيداعات بالدولار دائماً (DollarAgentTx.usdAmount)، فالفواتير تُحوَّل
    // للدولار قبل الطرح. فاتورة بالجنيه بدون سعر صرف تُستبعد ويظهر تنبيه،
    // بدلاً من طرح جنيه من دولار.
    let invoicesUsd = 0;
    let unconverted = 0;
    for (const inv of invoiceRows) {
      if (inv.currency === 'USD') { invoicesUsd += inv.net; continue; }
      if (inv.exchangeRate && inv.exchangeRate > 0) invoicesUsd += inv.net / inv.exchangeRate;
      else unconverted += 1;
    }

    return {
      // الأرصدة هنا بالدولار لأن الإيداعات بالدولار
      party: { id: supplier.uid, name: supplier.name, currency: 'USD' as const },
      depositsTotal: r2(depositsTotal),
      invoicesTotal: r2(invoicesUsd),
      // المطلوب في التاب: الإيداعات − الفواتير
      balance: r2(depositsTotal - invoicesUsd),
      ledgerBalance: r2(ledgerBalance),
      /** فواتير بعملة غير الدولار بدون سعر صرف — مستبعدة من الطرح */
      mixedCurrency: unconverted > 0,
      unconvertedInvoices: unconverted,
      deposits: deposits.map((d) => ({
        id: d.uid,
        date: d.date,
        amount: d.usdAmount,
        // سعر الإيداع — بيتختم وقت التوريد، ومنه قيمة الإيداع بالجنيه
        depositRate: d.exchangeRate,
        egpValue: r2(d.usdAmount * d.exchangeRate),
        agentName: d.agent?.name ?? null,
        note: d.note,
      })),
      invoices: invoiceRows,
    };
  }
}
