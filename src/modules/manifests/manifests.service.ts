import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { computeVehicleProfits, SHIP_KIND_LABEL, SHIPPING_EXPENSE_TX_TYPE } from '../../common/vehicle-profit';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateManifestDto, ShippingExpenseDto, UpdateManifestDto } from './dto/manifests.dto';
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
      const byKind = Object.fromEntries(kinds.map((k) => [k, r.vehicleExpenses.lines.filter((l) => l.kind === k)])) as Record<(typeof kinds)[number], typeof r.vehicleExpenses.lines>;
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

  /** حذف مصروف على عربية من صفحة «الشحن» — مصروف الشحن أو مصروف قديم على بند مربوط بعربية. */
  async removeShippingExpense(txUid: string) {
    const t = await this.prisma.transaction.findUnique({
      where: { uid: txUid },
      select: { id: true, type: true, manifestId: true, groupId: true, category: { select: { vehicleLink: true } } },
    });
    if (!t) throw new NotFoundException('الحركة غير موجودة. ربما تم حذفها من قبل');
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

  async create(dto: CreateManifestDto) {
    if (dto.invoiceId && dto.dealId) throw new BadRequestException('اربط الكشف بفاتورة أو بعملية بيع خارجي، وليس الاثنين');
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
    return manifest;
  }

  async peekNextNo(clientName: string): Promise<{ no: string }> {
    return { no: await this.repo.nextNoForClient(clientName) };
  }

  async update(id: string, dto: UpdateManifestDto) {
    if (dto.invoiceId && dto.dealId) throw new BadRequestException('اربط الكشف بفاتورة أو بعملية بيع خارجي، وليس الاثنين');
    const touchesDoc = dto.invoiceId !== undefined || dto.dealId !== undefined;
    const cur = await this.prisma.manifest.findUnique({
      where: { uid: id },
      select: { invoiceId: true, dealId: true, clientName: true, invoice: { select: { uid: true } }, deal: { select: { uid: true } } },
    });
    if (!cur) throw new NotFoundException('الكشف غير موجود');
    const prev = { invoiceId: cur.invoiceId, dealId: cur.dealId, clientName: cur.clientName };
    // التحقق عند تغيير العميل أو المستند فقط، حتى لا يمنع حفظ كشف قديم بتعديل بسيط
    const clientChanged = dto.clientName !== undefined && dto.clientName.trim() !== cur.clientName.trim();
    const docChanged = (dto.invoiceId !== undefined && (dto.invoiceId || null) !== (cur.invoice?.uid ?? null))
      || (dto.dealId !== undefined && (dto.dealId || null) !== (cur.deal?.uid ?? null));
    if (clientChanged || docChanged) await this.assertDocForClient(dto, cur.clientName);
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
    return manifest;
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

  remove(id: string) { return this.repo.remove(id); }
}
