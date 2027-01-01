import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { computeVehicleProfits, SHIP_KIND_LABEL, SHIPPING_EXPENSE_TX_TYPE } from '../../common/vehicle-profit';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { randomUUID } from 'crypto';
import { CartonsTopupDto, CreateManifestDto, LoadingPaymentDto, ShippingExpenseDto, UpdateManifestDto } from './dto/manifests.dto';
import { CARTONS_TOPUP_TYPE, cartonsAccount } from '../../common/cartons-account';
import { lastShiftRates, shiftPreview, syncDocCosts, syncManifestCosts } from '../../common/manifest-costs';
import { LOADING_PAY_TYPE, loadingAccount } from '../../common/loading-account';
import { HOLDERS, takenForManifest } from '../../common/doc-link';
import { ManifestsRepository } from './manifests.repository';
import { DriversService } from '../drivers/drivers.service';
import { autoPairManifest, copyManifestToTrip, propagateManifestEdit, syncManifestTrips } from '../../common/manifest-trip-sync';

@Injectable()
export class ManifestsService {
  constructor(
    private repo: ManifestsRepository,
    private driversService: DriversService,
    private prisma: PrismaService,
  ) {}

  /**
   * صفحة «الشحن»: كل عربية في الفترة (بتاريخ الكشف) وأعمدتها. كل عمود من مكانه الأصلي، فالربح
   * هنا = ربح العربية في كشفها وفي تقرير «ربح كل عربية»:
   *   ناولون = رحلات كشف السائقين · جمرك = حركات «جمارك» على مكتب التخليص
   *   تحميل/شفتنة/تطريد/مصاريف = «مصروف شحن» من صرف النقدية (والمصروفات القديمة على بند مربوط
   *   بعربية حسب اسم البند) · ناولون فاتورة البيع المربوطة بالعربية يدخل «مصاريف».
   */
  async shippingGrid(from?: string, to?: string) {
    const valid = (s?: string) => (s && !Number.isNaN(new Date(s).getTime()) ? new Date(s) : undefined);
    const gte = valid(from);
    const toD = valid(to);
    const lt = toD ? new Date(toD.getTime() + 86400000) : undefined;
    const rows = await computeVehicleProfits(this.prisma, gte || lt ? { date: { gte, lt } } : {});
    const kinds = ['LOADING', 'SHIFTING', 'EVICTION', 'OTHER'] as const;
    return rows.map((r) => {
      // المبني من كشف العربية للقراءة هنا، ويتعدّل من الكشف.
      const vehicleLines = r.vehicleExpenses.lines.map((l) => ({ ...l, readOnly: l.auto }));
      const byKind = Object.fromEntries(kinds.map((k) => [k, vehicleLines.filter((l) => l.kind === k)])) as Record<(typeof kinds)[number], typeof vehicleLines>;
      const freightAsOther = r.freight.lines.map((l) => ({
        id: l.id, date: l.date, category: `ناولون فاتورة #${l.invoiceNo}`, kind: 'OTHER' as const,
        amount: l.amount, note: l.note, treasury: l.treasury, readOnly: true,
      }));
      const col = (lines: { amount: number }[]) => ({ total: lines.reduce((s, l) => s + l.amount, 0), lines });
      return {
        id: r.id, no: r.no, date: r.date, clientName: r.clientName,
        vehicleNo: r.vehicleNo, trailerNo: r.trailerNo, vehicleLabel: r.vehicleLabel, driverName: r.driverName,
        invoice: r.invoice, deal: r.deal,
        revenue: r.revenueTotal,
        freight: col(r.rent.lines),
        customs: col(r.customs.lines),
        loading: col(byKind.LOADING),
        shifting: col(byKind.SHIFTING),
        eviction: col(byKind.EVICTION),
        other: col([...byKind.OTHER, ...freightAsOther]),
        costs: r.costs,
        profit: r.profit,
      };
    });
  }

  /** مصروف شحن على عربية — نفس حركة «صرف النقدية ← شحن»: يخرج من خزنة بالجنيه. */
  async addShippingExpense(uid: string, dto: ShippingExpenseDto, createdById?: number) {
    if (!(dto.amount > 0)) throw new BadRequestException('اكتب المبلغ');
    if (dto.onAccount) {
      if (dto.shipKind !== 'LOADING') throw new BadRequestException('الترحيل على الحساب للتحميل فقط');
      return this.addLoading(uid, { amount: dto.amount, date: dto.date, note: dto.note }, createdById);
    }
    if (dto.shipKind === 'SHIFTING') throw new BadRequestException('الشفتنة تُسجَّل من كشف العربية وتُخصم من رصيد الكراتين');
    if (!dto.treasuryId) throw new BadRequestException('اختر الخزنة');
    const [m, tr] = await Promise.all([
      this.prisma.manifest.findUnique({ where: { uid }, select: { id: true, no: true } }),
      this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true, name: true, currency: true } }),
    ]);
    if (!m) throw new NotFoundException('الكشف غير موجود');
    if (!tr) throw new BadRequestException('اختر الخزنة');
    if (tr.currency !== 'EGP') throw new BadRequestException('مصروف الشحن بالجنيه. اختر خزنة بالجنيه');
    const label = SHIP_KIND_LABEL[dto.shipKind];
    const tx = await this.prisma.transaction.create({
      data: {
        date: new Date(dto.date), type: SHIPPING_EXPENSE_TX_TYPE, shipKind: dto.shipKind,
        manifestId: m.id, treasuryId: tr.id, cashOut: dto.amount,
        note: dto.note?.trim() || null,
        ...(createdById ? { createdById } : {}),
      },
      select: { uid: true },
    });
    return { id: tx.uid, summary: `مصروف شحن (${label}) ${dto.amount} ج — عربية ${m.no} من خزينة ${tr.name}` };
  }

  /**
   * تحميل العربية على حساب «العمالة» (بدون خزنة): له على الحساب، ويدخل تكاليف العربية
   * في عمود «تحميل» وربح الشحن. يتسدّد بعدين من التاب أو من صرف النقدية.
   */
  private async addLoading(uid: string, dto: { amount: number; date: string; note?: string }, createdById?: number) {
    if (!(dto.amount > 0)) throw new BadRequestException('اكتب مبلغ التحميل');
    const m = await this.prisma.manifest.findUnique({ where: { uid }, select: { id: true, no: true } });
    if (!m) throw new NotFoundException('الكشف غير موجود');
    const acc = await loadingAccount(this.prisma);
    const tx = await this.prisma.transaction.create({
      data: {
        date: new Date(dto.date), type: SHIPPING_EXPENSE_TX_TYPE, shipKind: 'LOADING',
        manifestId: m.id, partyId: acc.id, credit: dto.amount, expAmt: dto.amount,
        note: dto.note?.trim() || null,
        ...(createdById ? { createdById } : {}),
      },
      select: { uid: true },
    });
    return { id: tx.uid, summary: `تحميل ${dto.amount} ج — عربية ${m.no} على حساب ${acc.name}` };
  }

  /**
   * كشف حساب «العمالة» أو «رصيد الكراتين»: حركات الفترة برصيد تراكمي يبدأ من رصيد ما قبلها.
   * sign = 1: الرصيد = له − عليه (المتبقي للعمالة) · sign = −1: عليه − له (المتاح من الكراتين).
   */
  private async accountStatement(acc: { id: number; uid: string; name: string; opening: number }, sign: 1 | -1, from?: string, to?: string) {
    const valid = (s?: string) => (s && !Number.isNaN(new Date(s).getTime()) ? new Date(s) : undefined);
    const gte = valid(from);
    const toD = valid(to);
    const lt = toD ? new Date(toD.getTime() + 86400000) : undefined;
    const sum = async (where: Record<string, unknown>) => {
      const a = await this.prisma.transaction.aggregate({ where: { partyId: acc.id, ...where }, _sum: { credit: true, debit: true } });
      return sign * ((a._sum.credit || 0) - (a._sum.debit || 0));
    };
    const [opening, total, txs] = await Promise.all([
      gte ? sum({ date: { lt: gte } }) : Promise.resolve(0),
      sum({}),
      this.prisma.transaction.findMany({
        where: { partyId: acc.id, ...(gte || lt ? { date: { gte, lt } } : {}) },
        select: {
          uid: true, date: true, type: true, note: true, credit: true, debit: true, groupId: true, shipKind: true, manifestAuto: true,
          treasury: { select: { name: true } },
          manifest: { select: { uid: true, no: true, vehicleNo: true, trailerNo: true, vehicleLabel: true, clientName: true, shiftCartons: true, shiftPrice: true, shiftLabor: true, items: { select: { name: true, qty: true } } } },
        },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      }),
    ]);
    // رصيد الحساب الافتتاحي (+ = عليه).
    const base = -sign * (acc.opening || 0);
    let bal = base + opening;
    const rows = txs.map((t) => {
      bal += sign * ((t.credit || 0) - (t.debit || 0));
      return { ...t, balance: bal };
    });
    return { account: { id: acc.uid, name: acc.name }, opening: base + opening, closing: bal, balance: base + total, rows };
  }

  /** تاب «العمالة»: التحميل والشفتنة له والسداد عليه، فالرصيد = المتبقي للسداد. */
  async loadingStatement(from?: string, to?: string) {
    const s = await this.accountStatement(await loadingAccount(this.prisma), 1, from, to);
    return {
      ...s,
      loaded: s.rows.reduce((n, r) => n + (r.credit || 0), 0),
      paid: s.rows.reduce((n, r) => n + (r.debit || 0), 0),
      rows: s.rows.map((t) => ({
        id: t.uid, date: t.date, type: t.type, note: t.note,
        kind: t.type === SHIPPING_EXPENSE_TX_TYPE ? (t.shipKind === 'SHIFTING' ? 'SHIFTING' as const : 'LOADING' as const)
          : t.type === LOADING_PAY_TYPE ? 'PAYMENT' as const : 'OTHER' as const,
        auto: !!t.manifestAuto,
        credit: t.credit, debit: t.debit, balance: t.balance,
        treasury: t.treasury?.name ?? null, manifest: t.manifest,
      })),
    };
  }

  /** تاب «الكراتين»: المسجّل يزيد الرصيد، وشفتنة العربيات تتخصم منه. */
  async cartonsStatement(from?: string, to?: string) {
    const s = await this.accountStatement(await cartonsAccount(this.prisma), -1, from, to);
    const groups = s.rows.map((r) => r.groupId).filter((g): g is string => !!g);
    // اللي دفع لمورد الكراتين مباشرة: الرجل التانية من نفس العملية.
    const payers = groups.length
      ? await this.prisma.transaction.findMany({ where: { groupId: { in: groups }, type: CARTONS_TOPUP_TYPE, credit: { gt: 0 } }, select: { groupId: true, party: { select: { name: true } } } })
      : [];
    const payerOf = new Map(payers.map((p) => [p.groupId, p.party?.name ?? null]));
    const { price } = await lastShiftRates(this.prisma);
    return {
      ...s, price,
      added: s.rows.reduce((n, r) => n + (r.debit || 0), 0),
      used: s.rows.reduce((n, r) => n + (r.credit || 0), 0),
      rows: s.rows.map((t) => ({
        id: t.uid, date: t.date, type: t.type, note: t.note,
        kind: t.type === CARTONS_TOPUP_TYPE ? 'TOPUP' as const : t.manifestAuto ? 'SHIFTING' as const : 'OTHER' as const,
        added: t.debit, used: t.credit, balance: t.balance,
        treasury: t.treasury?.name ?? null, payer: t.groupId ? payerOf.get(t.groupId) ?? null : null, manifest: t.manifest,
      })),
    };
  }

  /** تسجيل رصيد كراتين: من خزنة بالجنيه، أو عميل/مورد دفع لمورد الكراتين (له على حسابه، بدون خزنة). */
  async topupCartons(dto: CartonsTopupDto, createdById?: number) {
    if (!(dto.amount > 0)) throw new BadRequestException('اكتب المبلغ');
    if (!!dto.treasuryId === !!dto.partyId) throw new BadRequestException('اختر الخزنة، أو العميل أو المورد الذي دفع');
    const acc = await cartonsAccount(this.prisma);
    const base = { date: new Date(dto.date), type: CARTONS_TOPUP_TYPE, note: dto.note?.trim() || null, ...(createdById ? { createdById } : {}) };
    if (dto.treasuryId) {
      const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true, name: true, currency: true } });
      if (!tr) throw new BadRequestException('اختر الخزنة');
      if (tr.currency !== 'EGP') throw new BadRequestException('رصيد الكراتين بالجنيه. اختر خزنة بالجنيه');
      const tx = await this.prisma.transaction.create({ data: { ...base, partyId: acc.id, treasuryId: tr.id, debit: dto.amount, cashOut: dto.amount }, select: { uid: true } });
      return { id: tx.uid, summary: `رصيد كراتين ${dto.amount} ج من خزينة ${tr.name}` };
    }
    const p = await this.prisma.party.findUnique({ where: { uid: dto.partyId }, select: { id: true, name: true, role: true, currency: true } });
    if (!p || (p.role !== 'CLIENT' && p.role !== 'SUPPLIER')) throw new BadRequestException('اختر العميل أو المورد');
    if (p.currency !== 'EGP') throw new BadRequestException('رصيد الكراتين بالجنيه. اختر حساباً بالجنيه');
    const groupId = randomUUID();
    const [tx] = await this.prisma.$transaction([
      this.prisma.transaction.create({ data: { ...base, partyId: acc.id, debit: dto.amount, groupId }, select: { uid: true } }),
      this.prisma.transaction.create({ data: { ...base, note: base.note ?? 'دفع ثمن كراتين لمورد الكراتين', partyId: p.id, credit: dto.amount, groupId } }),
    ]);
    return { id: tx.uid, summary: `رصيد كراتين ${dto.amount} ج دفعه ${p.name}` };
  }

  async removeCartonsTopup(txUid: string) {
    const t = await this.prisma.transaction.findUnique({ where: { uid: txUid }, select: { id: true, type: true, groupId: true } });
    if (!t || t.type !== CARTONS_TOPUP_TYPE) throw new NotFoundException('الحركة غير موجودة. ربما تم حذفها من قبل');
    await this.prisma.transaction.deleteMany({ where: t.groupId ? { groupId: t.groupId } : { id: t.id } });
    return { ok: true, summary: 'حذف رصيد كراتين' };
  }

  async shiftPreview(q: { invoiceId?: string; dealId?: string; manifestId?: string; load?: string }) {
    const [inv, deal, m] = await Promise.all([
      q.invoiceId ? this.prisma.invoice.findUnique({ where: { uid: q.invoiceId }, select: { id: true } }) : null,
      q.dealId ? this.prisma.deal.findUnique({ where: { uid: q.dealId }, select: { id: true } }) : null,
      q.manifestId ? this.prisma.manifest.findUnique({ where: { uid: q.manifestId }, select: { id: true } }) : null,
    ]);
    return shiftPreview(this.prisma, { invoiceId: inv?.id, dealId: deal?.id }, Number(q.load) || 0, m?.id);
  }

  /** العدد اليدوي لازم يتكتب، وغير اليدوي يتحسب من الفاتورة فلا يُقبل من الشاشة. */
  private normalizeCosts<T extends CreateManifestDto | UpdateManifestDto>(dto: T): T {
    if (dto.shiftMode === 'MANUAL' && !((dto.shiftCartons ?? 0) > 0)) throw new BadRequestException('اكتب عدد كراتين الشفتنة');
    if (dto.shiftMode === 'MANUAL') return dto;
    const { shiftCartons: _ignored, ...rest } = dto;
    return (dto.shiftMode === 'NONE' ? { ...rest, shiftCartons: 0 } : rest) as T;
  }

  /** سداد من رصيد «العمالة» — يخرج من خزنة بالجنيه، وعليه على الحساب (مش مصروف تاني). */
  async payLoading(dto: LoadingPaymentDto, createdById?: number) {
    if (!(dto.amount > 0)) throw new BadRequestException('اكتب المبلغ');
    const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true, name: true, currency: true } });
    if (!tr) throw new BadRequestException('اختر الخزنة');
    if (tr.currency !== 'EGP') throw new BadRequestException('السداد من خزنة بالجنيه فقط');
    const acc = await loadingAccount(this.prisma);
    const tx = await this.prisma.transaction.create({
      data: {
        date: new Date(dto.date), type: LOADING_PAY_TYPE, partyId: acc.id, treasuryId: tr.id,
        debit: dto.amount, cashOut: dto.amount,
        note: dto.note?.trim() || null,
        ...(createdById ? { createdById } : {}),
      },
      select: { uid: true },
    });
    return { id: tx.uid, summary: `سداد عمالة ${dto.amount} ج من خزينة ${tr.name}` };
  }

  async removeLoadingPayment(txUid: string) {
    const t = await this.prisma.transaction.findUnique({ where: { uid: txUid }, select: { id: true, type: true, groupId: true } });
    if (!t || t.type !== LOADING_PAY_TYPE) throw new NotFoundException('السداد غير موجود. ربما تم حذفه من قبل');
    if (t.groupId) throw new BadRequestException('هذه الحركة مرتبطة بحركات أخرى. احذفها من الخزنة');
    await this.prisma.transaction.delete({ where: { id: t.id } });
    return { ok: true, summary: 'حذف سداد عمالة' };
  }

  /** حذف مصروف على عربية من صفحة «الشحن» — مصروف الشحن أو مصروف قديم على بند مربوط بعربية. */
  async removeShippingExpense(txUid: string) {
    const t = await this.prisma.transaction.findUnique({
      where: { uid: txUid },
      select: { id: true, type: true, manifestId: true, groupId: true, manifestAuto: true, category: { select: { vehicleLink: true } } },
    });
    if (!t) throw new NotFoundException('الحركة غير موجودة. ربما تم حذفها من قبل');
    if (t.manifestAuto) throw new BadRequestException('المبلغ مسجّل من كشف العربية. عدّله من الكشف');
    const allowed = t.manifestId != null && (t.type === SHIPPING_EXPENSE_TX_TYPE || (t.type.startsWith('مصروف') && !!t.category?.vehicleLink));
    if (!allowed) throw new BadRequestException('هذه الحركة ليست مصروفاً على عربية. احذفها من شاشتها');
    if (t.groupId) throw new BadRequestException('هذه الحركة مرتبطة بحركات أخرى. احذفها من الخزنة');
    await this.prisma.transaction.delete({ where: { id: t.id } });
    return { ok: true, summary: 'حذف مصروف شحن' };
  }

  async shipping(uid: string) {
    const [row] = await computeVehicleProfits(this.prisma, { uid });
    if (!row) throw new NotFoundException('الكشف غير موجود');
    return row;
  }

  /** ربط/فك بند شحن من فاتورة العربية بالعربية. */
  async assignCharge(uid: string, chargeUid: string, assign: boolean) {
    const m = await this.prisma.manifest.findUnique({ where: { uid }, select: { id: true, invoiceId: true, dealId: true } });
    if (!m) throw new NotFoundException('الكشف غير موجود');
    // البند ممكن يكون على عملية بيع خارجي بدل الفاتورة — نفس القواعد.
    const dc = await this.prisma.dealCharge.findUnique({ where: { uid: chargeUid }, select: { id: true, dealId: true, manifestId: true } });
    if (dc) {
      if (dc.dealId !== m.dealId) throw new BadRequestException('البند ليس على عملية هذه العربية');
      if (!assign && dc.manifestId !== m.id) throw new BadRequestException('البند غير مربوط بهذه العربية');
      await this.prisma.dealCharge.update({ where: { id: dc.id }, data: { manifestId: assign ? m.id : null } });
      return { ok: true };
    }
    const c = await this.prisma.invoiceCharge.findUnique({ where: { uid: chargeUid }, select: { id: true, invoiceId: true, manifestId: true } });
    if (!c) throw new NotFoundException('البند غير موجود');
    if (c.invoiceId !== m.invoiceId) throw new BadRequestException('البند ليس على فاتورة هذه العربية');
    if (!assign && c.manifestId !== m.id) throw new BadRequestException('البند غير مربوط بهذه العربية');
    await this.prisma.invoiceCharge.update({ where: { id: c.id }, data: { manifestId: assign ? m.id : null } });
    return { ok: true };
  }

  findAll(q: PaginationQueryDto) { return this.repo.findAll(q); }
  /**
   * الكشف + إجمالي تخليصه. بنجمع حركات الجمارك هنا ونشيل الحركات الخام من الرد —
   * الشاشة محتاجة الإجمالي بس، مش كل حركة.
   */
  async findOne(id: string) {
    const m: any = await this.repo.findOne(id);
    if (!m) return m;
    const { transactions, clearingAgentParty, ...rest } = m;
    const total = (transactions ?? []).reduce((s: number, t: any) => s + (t.credit || 0), 0);
    // بيانات السائق للورقة والإقرار: الكشف أولاً، وبعده رحلته، وبعده سجل السائقين
    const trip = (rest.driverTrips ?? [])[0];
    const driverName = rest.driverName?.trim() || trip?.driverName || null;
    const reg = driverName && (!rest.driverPhone || !rest.driverNID)
      ? await this.prisma.driver.findUnique({ where: { name: driverName }, select: { phone: true, nationalId: true } })
      : null;
    return {
      ...rest,
      driverName,
      driverPhone: rest.driverPhone || reg?.phone || null,
      driverNID: rest.driverNID || reg?.nationalId || null,
      vehicleNo: rest.vehicleNo || trip?.vehicleNo || null,
      trailerNo: rest.trailerNo || trip?.trailerNo || null,
      vehicleLabel: rest.vehicleLabel || trip?.vehicleLabel || null,
      clearance: total || clearingAgentParty
        ? { total, agent: clearingAgentParty ?? null }
        : null,
    };
  }
  findForParty(partyUid: string) { return this.repo.findForParty(partyUid); }

  async create(dto: CreateManifestDto, createdById?: number) {
    dto = this.normalizeCosts(dto);
    if (dto.invoiceId && dto.dealId) throw new BadRequestException('اربط الكشف بفاتورة أو بعملية بيع خارجي، وليس الاثنين');
    await this.assertDocFree(dto, { id: null, ours: (dto.vehicleSource ?? 'OURS') === 'OURS', hasTrip: false });
    const finalNo = dto.no?.trim() || (await this.repo.nextNoForClient(dto.clientName));
    const manifest = await this.repo.create(dto, finalNo);
    if (dto.driverName?.trim()) {
      this.driversService.upsertByName(dto.driverName.trim(), {
        nationalId: dto.driverNID || undefined,
        phone: dto.driverPhone || undefined,
        vehicleNo: dto.vehicleNo || undefined,
        vehicleLabel: dto.vehicleLabel || undefined,
        trailerNo: dto.trailerNo || undefined,
      }).catch(() => {});
    }
    // كشف من غير رحلة: يدوّر على رحلة السائق بتاعته ويتربط بيها تلقائياً
    await autoPairManifest(this.prisma, manifest.id);
    await syncManifestCosts(this.prisma, manifest.id, createdById);
    return manifest;
  }

  async peekNextNo(clientName: string): Promise<{ no: string }> {
    return { no: await this.repo.nextNoForClient(clientName) };
  }

  async update(id: string, dto: UpdateManifestDto, createdById?: number) {
    dto = this.normalizeCosts(dto);
    if (dto.invoiceId && dto.dealId) throw new BadRequestException('اربط الكشف بفاتورة أو بعملية بيع خارجي، وليس الاثنين');
    const touchesDoc = dto.invoiceId !== undefined || dto.dealId !== undefined;
    const cur = await this.prisma.manifest.findUnique({
      where: { uid: id },
      select: {
        id: true, vehicleSource: true, _count: { select: { driverTrips: true } },
        invoiceId: true, dealId: true, clientName: true, invoice: { select: { uid: true } }, deal: { select: { uid: true } },
      },
    });
    if (!cur) throw new NotFoundException('الكشف غير موجود');
    const prev = { invoiceId: cur.invoiceId, dealId: cur.dealId, clientName: cur.clientName };
    // التحقق عند تغيير العميل أو المستند فقط، حتى لا يمنع حفظ كشف قديم بتعديل بسيط
    const clientChanged = dto.clientName !== undefined && dto.clientName.trim() !== cur.clientName.trim();
    const docChanged = (dto.invoiceId !== undefined && (dto.invoiceId || null) !== (cur.invoice?.uid ?? null))
      || (dto.dealId !== undefined && (dto.dealId || null) !== (cur.deal?.uid ?? null));
    if (clientChanged || docChanged) await this.assertDocForClient(dto, cur.clientName);
    if (docChanged) {
      await this.assertDocFree(dto, { id: cur.id, ours: (dto.vehicleSource ?? cur.vehicleSource) === 'OURS', hasTrip: cur._count.driverTrips > 0 });
    }
    const manifest = await this.repo.update(id, dto);
    // رحلة السائق بتتربط/تتفك مع فاتورة كشف عربيتها
    if (touchesDoc) await syncManifestTrips(this.prisma, manifest.id, prev);
    // بنود الشحن والمصاريف والعميل على الرحلة والحسابات بتمشي ورا التعديل
    await propagateManifestEdit(this.prisma, manifest.id, prev);
    // تعديل السائق أو العربية على الكشف بيتنقل لرحلته
    const touchesDriver = ['driverName', 'vehicleNo', 'vehicleLabel', 'trailerNo'].some((k) => (dto as any)[k] !== undefined);
    if (touchesDriver) await copyManifestToTrip(this.prisma, manifest.id);
    if (dto.driverName?.trim()) {
      this.driversService.upsertByName(dto.driverName.trim(), {
        nationalId: dto.driverNID || undefined,
        phone: dto.driverPhone || undefined,
        vehicleNo: dto.vehicleNo || undefined,
        vehicleLabel: dto.vehicleLabel || undefined,
        trailerNo: dto.trailerNo || undefined,
      }).catch(() => {});
    }
    // كشف من غير رحلة: يدوّر على رحلة السائق بتاعته ويتربط بيها تلقائياً
    await autoPairManifest(this.prisma, manifest.id);
    await syncManifestCosts(this.prisma, manifest.id, createdById);
    // الكشف ساب مستنده القديم: عربياته التانية تاخد نصيبه من الشفتنة.
    if (docChanged && (prev.invoiceId != null || prev.dealId != null)) await syncDocCosts(this.prisma, prev, createdById);
    return manifest;
  }
  /** الفاتورة أو البيع الخارجي يتربط مرة واحدة (common/doc-link.ts). */
  private async assertDocFree(dto: { invoiceId?: string; dealId?: string }, me: { id: number | null; ours: boolean; hasTrip: boolean }) {
    const select = { no: true, ...HOLDERS } as const;
    const doc = dto.invoiceId
      ? await this.prisma.invoice.findUnique({ where: { uid: dto.invoiceId }, select })
      : dto.dealId ? await this.prisma.deal.findUnique({ where: { uid: dto.dealId }, select }) : null;
    const by = doc && takenForManifest(doc, me);
    if (by) throw new BadRequestException(`${dto.invoiceId ? 'الفاتورة' : 'عملية البيع الخارجي'} رقم ${doc.no} مربوطة بالفعل: ${by}. فك الربط هناك أولاً`);
  }

  /** مستندات العميل المربوطة بعربية أو رحلة أخرى، ومكان ربطها — قوائم الاختيار تعطّلها. */
  async linkedDocs(clientName: string, manifestUid?: string) {
    const name = clientName?.trim();
    if (!name) return [];
    const cur = manifestUid
      ? await this.prisma.manifest.findUnique({ where: { uid: manifestUid }, select: { id: true, vehicleSource: true, _count: { select: { driverTrips: true } } } })
      : null;
    const me = { id: cur?.id ?? null, ours: (cur?.vehicleSource ?? 'OURS') === 'OURS', hasTrip: !!cur?._count.driverTrips };
    const linked = { OR: [{ manifests: { some: {} } }, { driverTrip: { isNot: null } }] };
    const select = { uid: true, ...HOLDERS } as const;
    const [invoices, deals] = await Promise.all([
      this.prisma.invoice.findMany({ where: { party: { name }, ...linked }, select }),
      this.prisma.deal.findMany({ where: { client: { name }, ...linked }, select }),
    ]);
    return [
      ...invoices.map((d) => ({ docId: d.uid, type: 'invoice' as const, by: takenForManifest(d, me) })),
      ...deals.map((d) => ({ docId: d.uid, type: 'deal' as const, by: takenForManifest(d, me) })),
    ].filter((d) => d.by);
  }

  /**
   * تغيير العميل أو المستند: المستند المربوط لازم يكون لنفس عميل الكشف، وإلا العربية
   * هتتحسب على فاتورة عميل وحسابها على عميل تاني.
   */
  private async assertDocForClient(dto: UpdateManifestDto, prevClient: string) {
    const client = (dto.clientName ?? prevClient).trim();
    if (dto.invoiceId) {
      const inv = await this.prisma.invoice.findUnique({ where: { uid: dto.invoiceId }, select: { no: true, party: { select: { name: true } } } });
      if (!inv) throw new NotFoundException('الفاتورة غير موجودة');
      if (inv.party && inv.party.name.trim() !== client) throw new BadRequestException(`الفاتورة رقم ${inv.no} ليست للعميل ${client}`);
    }
    if (dto.dealId) {
      const deal = await this.prisma.deal.findUnique({ where: { uid: dto.dealId }, select: { no: true, client: { select: { name: true } } } });
      if (!deal) throw new NotFoundException('العملية غير موجودة');
      if (deal.client && deal.client.name.trim() !== client) throw new BadRequestException(`عملية البيع الخارجي رقم ${deal.no} ليست للعميل ${client}`);
    }
  }

  async remove(id: string) {
    const doc = await this.prisma.manifest.findUnique({ where: { uid: id }, select: { invoiceId: true, dealId: true } });
    const res = await this.repo.remove(id);
    if (doc && (doc.invoiceId != null || doc.dealId != null)) await syncDocCosts(this.prisma, doc);
    return res;
  }
}
