import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AddPaymentDto, CreateDriverTripDto, PatchWeightDiffDto, SetArrivalDto, UpdateDriverTripDto } from './dto/driver-trips.dto';
import { DriverTripsRepository } from './driver-trips.repository';
import { DriversService } from '../drivers/drivers.service';
import { AppConfigService } from '../config/config.service';
import { PrismaService } from '../../prisma/prisma.service';
import { hasDoc, sameDoc, takenForTrip } from '../../common/doc-link';
import { autoPairTrip, copyTripToManifest, syncManifestTrips, syncPairDocs, syncTripDocToManifest } from '../../common/manifest-trip-sync';

function daysBetween(from: Date, to: Date): number {
  return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

// الفاتورة المربوطة أو عملية البيع الخارجي (العملية مالهاش أصناف خدمية قديمة).
type TripInvoice = {
  items?: { qty: number; price: number; product: { name: string } | null }[];
  charges?: { qty: number; price: number; chargeType: { name: string } | null }[];
} | null;

// اللي بيتحصّل من العميل مقابل النقلة = بنود الشحن على الفاتورة المربوطة (+ بنود
// الخدمات القديمة المسجّلة كأصناف)، مقابل `agreedFreight` اللي بيتدفع للسواق.
function tripMargin(invoice: TripInvoice, agreedFreight: number) {
  const lines = [
    ...(invoice?.charges ?? []).map((c) => ({ name: c.chargeType?.name ?? '—', total: c.qty * c.price })),
    ...(invoice?.items ?? []).map((it) => ({ name: it.product?.name ?? '—', total: it.qty * it.price })),
  ];
  const collected = lines.reduce((s, l) => s + l.total, 0);
  return { collectedFreight: collected, collectedLines: lines, tripProfit: collected - agreedFreight };
}

@Injectable()
export class DriverTripsService {
  constructor(
    private repo: DriverTripsRepository,
    private driversService: DriversService,
    private configService: AppConfigService,
    private prisma: PrismaService,
  ) {}

  async create(dto: CreateDriverTripDto, createdById?: number) {
    let manifestId: number | null = null;
    if (dto.manifestId) {
      const m = await this.repo.findManifestByUid(dto.manifestId);
      if (!m) throw new NotFoundException('الكشف غير موجود');
      manifestId = m.id;
    }
    let partyId: number | null = null;
    let resolvedClientName = dto.clientName?.trim() || '';
    if (dto.partyId) {
      const p = await this.repo.findPartyByUid(dto.partyId);
      if (p) { partyId = p.id; if (!resolvedClientName) resolvedClientName = p.name; }
    }
    if (!resolvedClientName) throw new BadRequestException('يجب تحديد العميل');
    // الدفعة المقدمة والشاي نقدية بتخرج من خزنة — بنتحقق قبل إنشاء الرحلة عشان ما تتعملش نصها.
    if ((dto.initialPaid || 0) > 0 && !dto.initialPaidTreasuryId) throw new BadRequestException('اختر الخزنة التي تخرج منها الدفعة المقدمة');
    if ((dto.teaMoney || 0) > 0 && !dto.teaTreasuryId) throw new BadRequestException('اختر الخزنة التي يخرج منها شاي السائق');

    const trip = await this.repo.createTrip({
      manifestId,
      partyId,
      driverName: dto.driverName.trim(),
      vehicleNo: dto.vehicleNo?.trim() || null,
      vehicleLabel: dto.vehicleLabel?.trim() || null,
      trailerNo: dto.trailerNo?.trim() || null,
      clientName: resolvedClientName,
      departureDate: new Date(dto.departureDate),
      agreedFreight: dto.agreedFreight,
      note: dto.note?.trim() || null,
    });

    // auto-register the driver in the drivers registry (upsert by name — no-op if already exists)
    this.driversService.upsertByName(dto.driverName.trim(), {
      vehicleNo: dto.vehicleNo?.trim() || undefined,
      vehicleLabel: dto.vehicleLabel?.trim() || undefined,
      trailerNo: dto.trailerNo?.trim() || undefined,
    }).catch(() => {});

    if (dto.initialPaid && dto.initialPaid > 0) {
      if (dto.initialPaid > dto.agreedFreight + 0.001)
        throw new BadRequestException(`الدفعة المقدمة (${dto.initialPaid}) أكبر من الناولون المتفق عليه (${dto.agreedFreight})`);
      const treasury = dto.initialPaidTreasuryId ? await this.repo.findTreasuryByUid(dto.initialPaidTreasuryId) : null;
      await this.repo.createPaymentWithTreasuryTx(
        {
          tripId: trip.id,
          date: new Date(dto.departureDate),
          amount: dto.initialPaid,
          paymentType: 'freight',
          note: dto.initialPaidNote?.trim() || 'دفعة أولى',
        },
        treasury ? {
          date: new Date(dto.departureDate),
          type: 'driverFreight',
          cashOut: dto.initialPaid,
          treasuryId: treasury.id,
          createdById,
          note: `دفعة أولى ناولون (${dto.driverName.trim()})`,
        } : undefined,
      );
    }

    if (dto.teaMoney && dto.teaMoney > 0) {
      const treasury = dto.teaTreasuryId ? await this.repo.findTreasuryByUid(dto.teaTreasuryId) : null;
      await this.repo.createPaymentWithTreasuryTx(
        {
          tripId: trip.id,
          date: new Date(dto.departureDate),
          amount: dto.teaMoney,
          paymentType: 'tea',
          note: 'شاي سائق',
        },
        treasury ? {
          date: new Date(dto.departureDate),
          type: 'driverTea',
          cashOut: dto.teaMoney,
          treasuryId: treasury.id,
          createdById,
          note: `شاي سائق (${dto.driverName.trim()})`,
        } : undefined,
      );
    }

    // الرحلة بتاخد فاتورة كشف عربيتها تلقائياً
    if (manifestId) {
      await syncManifestTrips(this.prisma, manifestId);
      await copyTripToManifest(this.prisma, trip.id); // بيانات السائق على الكشف من رحلته
    } else await autoPairTrip(this.prisma, trip.id); // رحلة من غير كشف: تتربط بكشف عربيتها لو موجود

    return this.findOne(trip.uid);
  }

  async findAll(filters: { status?: string; pendingBalance?: boolean }) {
    const trips = await this.repo.findAll();
    const enriched = trips.map((t) => {
      const payments = (t as any).payments as Array<{ paymentType: string; amount: number }>;
      const totalFreightPaid    = payments.filter((p) => p.paymentType === 'freight').reduce((s, p) => s + p.amount, 0);
      const totalDelayPaid      = payments.filter((p) => p.paymentType === 'delay').reduce((s, p) => s + p.amount, 0);
      const totalAdvancePaid    = payments.filter((p) => p.paymentType === 'advance').reduce((s, p) => s + p.amount, 0);
      const totalWeightDiffPaid = payments.filter((p) => p.paymentType === 'weightDiff').reduce((s, p) => s + p.amount, 0);
      const remainingFreight    = Math.max(0, t.agreedFreight - totalFreightPaid);
      // السلفة بتتخصم من رصيد العطلات زي دفعة العطلة.
      const remainingDelay      = Math.max(0, (t.delayFee ?? 0) - totalDelayPaid - totalAdvancePaid);
      const remainingWeightDiff = Math.max(0, (t.weightDiffAmount ?? 0) - totalWeightDiffPaid);
      const trulyClosed = !!t.arrivalDate && remainingDelay === 0 && remainingWeightDiff === 0;
      return {
        ...t, totalFreightPaid, totalDelayPaid, totalAdvancePaid, totalWeightDiffPaid,
        remainingFreight, remainingDelay, remainingWeightDiff, trulyClosed,
        ...tripMargin((t as any).invoice ?? (t as any).deal, t.agreedFreight),
      };
    });
    let result = enriched;
    if (filters.status === 'open')   result = enriched.filter((t) => !t.arrivalDate || t.remainingDelay > 0 || t.remainingWeightDiff > 0);
    if (filters.status === 'closed') result = enriched.filter((t) => t.trulyClosed);
    if (filters.pendingBalance)      result = result.filter((t) => t.remainingFreight > 0 || t.remainingDelay > 0 || t.remainingWeightDiff > 0);
    return result;
  }

  async findOne(uid: string) {
    const trip = await this.repo.findByUid(uid);
    if (!trip) throw new NotFoundException('كشف السائق غير موجود');
    return { ...trip, ...tripMargin((trip as any).invoice ?? (trip as any).deal, trip.agreedFreight) };
  }

  // الفواتير اللي ينفع تتربط بالرحلة: نفس العميل، فيها بند خدمة، ولسه متربطتش
  // برحلة تانية (غير الفاتورة المربوطة حاليًا عشان تفضل ظاهرة في الاختيارات).
  async invoiceCandidates(uid: string) {
    const trip = await this.repo.findByUid(uid);
    if (!trip) throw new NotFoundException('كشف السائق غير موجود');
    if (!trip.partyId) return [];
    // فواتير البيع وعمليات البيع الخارجي في قائمة واحدة — `type` بيفرّق بينهم.
    const [invoices, deals] = await Promise.all([
      this.repo.candidateInvoices(trip.partyId, trip.invoiceId ?? null),
      this.repo.candidateDeals(trip.partyId, (trip as any).dealId ?? null),
    ]);
    // المربوط بكشف عربية أخرى لا يُعرض: المستند يتربط مرة واحدة
    const free = (d: any) => !takenForTrip(d, { id: trip.id, manifestId: trip.manifestId });
    const strip = ({ manifests: _m, driverTrip: _t, ...d }: any) => d;
    return [
      ...invoices.filter(free).map(strip).map((i) => ({ ...i, type: 'invoice' as const })),
      ...deals.filter(free).map(strip).map((d) => ({ ...d, items: [], type: 'deal' as const })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  // ربط/فك ربط الرحلة بفاتورة أو بعملية بيع خارجي. رحلة واحدة = مستند واحد، والعمود
  // unique في الداتابيز، فبنتأكد الأول بدل ما الإدخال يقع بخطأ constraint مش مفهوم.
  // ربط واحد منهم بيفك التاني.
  // الربط من هنا بيوصل لكشف العربية كمان (syncTripDocToManifest).
  async linkInvoice(uid: string, invoiceUid: string | null, dealUid: string | null = null) {
    const trip = await this.repo.findByUid(uid);
    if (!trip) throw new NotFoundException('كشف السائق غير موجود');
    const prev = { invoiceId: trip.invoiceId ?? null, dealId: (trip as any).dealId ?? null };
    const res = await this.linkInvoiceRaw(uid, trip, invoiceUid, dealUid);
    await syncTripDocToManifest(this.prisma, trip.id, prev);
    return res;
  }

  private async linkInvoiceRaw(uid: string, trip: any, invoiceUid: string | null, dealUid: string | null) {
    if (!invoiceUid && !dealUid) return this.repo.update(uid, { invoiceId: null, dealId: null });

    if (dealUid) {
      const deal = await this.repo.findDealByUid(dealUid);
      if (!deal) throw new NotFoundException('عملية البيع الخارجي غير موجودة');
      if (trip.partyId && deal.clientId !== trip.partyId) {
        throw new BadRequestException('العملية ليست لنفس عميل الرحلة');
      }
      const by = takenForTrip(deal, trip);
      if (by) throw new BadRequestException(`عملية البيع الخارجي رقم ${deal.no} مربوطة بالفعل: ${by}. فك الربط هناك أولاً`);
      await this.assertManifestFollows(trip, { dealId: deal.id });
      return this.repo.update(uid, { dealId: deal.id, invoiceId: null });
    }

    const invoice = await this.repo.findInvoiceByUid(invoiceUid!);
    if (!invoice) throw new NotFoundException('الفاتورة غير موجودة');
    if (invoice.kind !== 'SALE') throw new BadRequestException('الربط يكون بفاتورة بيع فقط');
    if (trip.partyId && invoice.partyId !== trip.partyId) {
      throw new BadRequestException('الفاتورة ليست لنفس عميل الرحلة');
    }
    const by = takenForTrip(invoice, trip);
    if (by) throw new BadRequestException(`الفاتورة رقم ${invoice.no} مربوطة بالفعل: ${by}. فك الربط هناك أولاً`);
    await this.assertManifestFollows(trip, { invoiceId: invoice.id });
    return this.repo.update(uid, { invoiceId: invoice.id, dealId: null });
  }

  /** كشف عربية الرحلة بياخد مستندها. لو عليه مستند تاني غير مستند الرحلة، الربط هيخلّيهم مختلفين. */
  private async assertManifestFollows(trip: any, next: { invoiceId?: number; dealId?: number }) {
    if (!trip.manifestId) return;
    const m = await this.prisma.manifest.findUnique({
      where: { id: trip.manifestId },
      select: { no: true, invoiceId: true, dealId: true, invoice: { select: { no: true } }, deal: { select: { no: true } } },
    });
    if (!m || !hasDoc(m) || sameDoc(m, next) || sameDoc(m, trip)) return;
    const cur = m.invoice ? `الفاتورة رقم ${m.invoice.no}` : `البيع الخارجي رقم ${m.deal?.no}`;
    throw new BadRequestException(`كشف العربية رقم ${m.no} مربوط بمستند آخر: ${cur}. غيّر الربط من كشف العربية`);
  }

  async update(uid: string, dto: UpdateDriverTripDto) {
    const before = await this.findOne(uid) as any;

    // الناولون المتفق عليه لا ينزل عن المدفوع للسائق فعلاً.
    if (dto.agreedFreight !== undefined) {
      const paid = (before.payments ?? [])
        .filter((p: any) => (p.paymentType ?? 'freight') === 'freight')
        .reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0);
      if (dto.agreedFreight + 0.005 < paid) {
        throw new BadRequestException(`المدفوع للسائق ${paid.toLocaleString('en-US')} أكبر من الناولون الجديد. احذف الدفعة الزائدة أولاً`);
      }
    }

    // ربط/فك ربط بكشف عربية. الكشف اللي عربيته من مكتب العميل مالوش رحلة سائق
    // عندنا، فبنمنع الربط بدل ما يحصل بالغلط ويفضل معلّق.
    let manifestId: number | null | undefined = undefined;
    if ('manifestId' in dto) {
      if (!dto.manifestId) {
        manifestId = null;
      } else {
        const m = await this.repo.findManifestByUid(dto.manifestId);
        if (!m) throw new NotFoundException('الكشف مش موجود');
        if (m.vehicleSource !== 'OURS') {
          throw new BadRequestException(
            `كشف رقم ${m.no} خروجه من مكتب شحن — مالوش كشف سائق عندنا`,
          );
        }
        if (m.id !== before.manifestId && hasDoc(before)) {
          // على الرحلة مستند: الكشف لازم يقدر ياخده، وإلا يبقى كل واحد على مستند
          if (hasDoc(m) && !sameDoc(m, before)) {
            throw new BadRequestException(`كشف رقم ${m.no} مربوط بفاتورة غير فاتورة الرحلة. فك ربط إحداهما أولاً`);
          }
          const holder = await this.prisma.manifest.findFirst({
            where: { id: { not: m.id }, ...(before.invoiceId != null ? { invoiceId: before.invoiceId } : { dealId: before.dealId }) },
            select: { no: true },
          });
          if (holder) throw new BadRequestException(`فاتورة الرحلة مربوطة بكشف العربية رقم ${holder.no}. فك الربط هناك أولاً`);
        }
        manifestId = m.id;
      }
    }

    let partyId: number | null | undefined = undefined;
    if ('partyId' in dto) {
      if (!dto.partyId) {
        partyId = null;
      } else {
        const p = await this.repo.findPartyByUid(dto.partyId);
        partyId = p?.id ?? null;
      }
    }
    const updated = await this.repo.update(uid, {
      ...(dto.driverName !== undefined ? { driverName: dto.driverName.trim() } : {}),
      ...(dto.vehicleNo !== undefined ? { vehicleNo: dto.vehicleNo.trim() || null } : {}),
      ...(dto.vehicleLabel !== undefined ? { vehicleLabel: dto.vehicleLabel.trim() || null } : {}),
      ...(dto.trailerNo !== undefined ? { trailerNo: dto.trailerNo.trim() || null } : {}),
      ...(dto.clientName !== undefined ? { clientName: dto.clientName.trim() } : {}),
      ...(dto.departureDate !== undefined ? { departureDate: new Date(dto.departureDate) } : {}),
      ...(dto.agreedFreight !== undefined ? { agreedFreight: dto.agreedFreight } : {}),
      ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
      ...(partyId !== undefined ? { partyId } : {}),
      ...(manifestId !== undefined ? { manifestId } : {}),
    });
    // ربط الرحلة بكشف عربية بيربطها بفاتورة الكشف تلقائياً، وبيانات السائق بتنزل على الكشف
    if (manifestId) {
      // والعكس: الكشف من غير مستند والرحلة عليها فاتورة، الكشف ياخدها
      await syncPairDocs(this.prisma, manifestId, updated.id);
      await copyTripToManifest(this.prisma, updated.id);
    }
    // فك الربط بالكشف صريح (manifestId = null) مابيرجعش يتربط تلقائياً
    else if (manifestId === undefined) {
      await autoPairTrip(this.prisma, updated.id);
      const touchesDriver = ['driverName', 'vehicleNo', 'vehicleLabel', 'trailerNo'].some((k) => (dto as any)[k] !== undefined);
      if (touchesDriver) await copyTripToManifest(this.prisma, updated.id);
    }

    // عميل جديد على الرحلة: العطلة وفرق الوزن ينتقلوا لحسابه.
    if (partyId && partyId !== before.partyId) {
      const ids = [before.delayTxId, before.weightDiffTxId].filter((x: any): x is number => x != null);
      if (ids.length) await this.prisma.transaction.updateMany({ where: { id: { in: ids } }, data: { partyId } });
    }
    // تاريخ قيام جديد لرحلة وصلت: العطلة تتحسب من جديد بنفس تاريخ الوصول وفرق الوزن.
    const departed = dto.departureDate !== undefined && new Date(dto.departureDate).getTime() !== new Date(before.departureDate).getTime();
    if (departed && before.arrivalDate) {
      return this.setArrival(uid, { arrivalDate: new Date(before.arrivalDate).toISOString(), weightDiffAmount: before.weightDiffAmount } as SetArrivalDto);
    }
    return updated;
  }

  async addPayment(uid: string, dto: AddPaymentDto, createdById?: number) {
    const trip = await this.findOne(uid);
    const paymentType = dto.paymentType === 'delay' ? 'delay'
                      : dto.paymentType === 'weightDiff' ? 'weightDiff'
                      : dto.paymentType === 'advance' ? 'advance'
                      : 'freight';
    const payments = (trip as any).payments as Array<{ paymentType: string; amount: number }>;

    if (paymentType === 'freight') {
      const totalFreightPaid = payments.filter((p) => p.paymentType === 'freight').reduce((s, p) => s + p.amount, 0);
      const remaining = trip.agreedFreight - totalFreightPaid;
      if (dto.amount > remaining + 0.001)
        throw new BadRequestException(`المبلغ (${dto.amount}) أكبر من الناولون المتبقي (${remaining})`);
    }

    if (paymentType === 'delay') {
      // العطلة المدفوعة والسلفة الاتنين بيخصموا من رصيد العطلات — فدفعة العطلة محدودة بالباقي بعدهم.
      const totalDelayPaid = payments.filter((p) => p.paymentType === 'delay').reduce((s, p) => s + p.amount, 0);
      const totalAdvance = payments.filter((p) => p.paymentType === 'advance').reduce((s, p) => s + p.amount, 0);
      const remaining = (trip.delayFee ?? 0) - totalDelayPaid - totalAdvance;
      if (dto.amount > remaining + 0.001)
        throw new BadRequestException(`المبلغ (${dto.amount}) أكبر من العطلة المتبقية (${remaining})`);
    }

    // السلفة كاش من خزنة زي باقي الدفعات، بس مفيش سقف — تقدر تزيد عن رصيد العطلات (سلفة مقدمة)
    // فيبقى رصيد العطلات سالب (السائق مدين). مفيش فاليديشن على المبلغ هنا.

    if (paymentType === 'weightDiff') {
      const totalWdPaid = payments.filter((p) => p.paymentType === 'weightDiff').reduce((s, p) => s + p.amount, 0);
      const remaining = (trip.weightDiffAmount ?? 0) - totalWdPaid;
      if (dto.amount > remaining + 0.001)
        throw new BadRequestException(`المبلغ (${dto.amount}) أكبر من فرق الوزن المتبقي (${remaining})`);
    }

    // ناولون على حساب مورد: دفعة للسائق وله على المورد، من غير حركة خزنة.
    if (dto.supplierId) {
      if (paymentType !== 'freight') throw new BadRequestException('الخصم على حساب مورد متاح لدفعات الناولون فقط');
      const supplier = await this.prisma.party.findUnique({ where: { uid: dto.supplierId }, select: { id: true, name: true, role: true, currency: true } });
      if (!supplier) throw new NotFoundException('المورد غير موجود');
      if (supplier.role !== 'SUPPLIER') throw new BadRequestException(`${supplier.name} غير مسجل كمورد`);
      if (supplier.currency === 'USD') throw new BadRequestException('لا يمكن إضافة ناولون بالجنيه على حساب مورد بالدولار');
      const vehicle = [trip.vehicleNo, trip.trailerNo].filter(Boolean).join(' / ');
      await this.repo.createPaymentWithTreasuryTx(
        { tripId: trip.id, date: new Date(dto.date), amount: dto.amount, paymentType, note: dto.note?.trim() || `على حساب المورد ${supplier.name}` },
        {
          date: new Date(dto.date), type: 'ناولون سائق على مورد', partyId: supplier.id, credit: dto.amount, activity: 'SHIPPING', createdById,
          note: dto.note?.trim() || `ناولون السائق ${trip.driverName}${vehicle ? ` — ${vehicle}` : ''} — عميل ${trip.clientName}`,
        },
      );
      return this.findOne(uid);
    }

    let treasury: { id: number } | null = null;
    if (dto.treasuryId) {
      treasury = await this.repo.findTreasuryByUid(dto.treasuryId) as any;
    }
    if (!treasury) throw new BadRequestException('اختر الخزنة التي يخرج منها المبلغ');

    const txType = paymentType === 'delay' ? 'driverDelay' : paymentType === 'weightDiff' ? 'driverWeightDiff' : paymentType === 'advance' ? 'driverAdvance' : 'driverFreight';
    const txNote = dto.note?.trim() || (paymentType === 'delay' ? `دفع عطلة (${trip.driverName})` : paymentType === 'weightDiff' ? `دفع فرق وزن (${trip.driverName})` : paymentType === 'advance' ? `سلفة (${trip.driverName})` : `دفع ناولون (${trip.driverName})`);
    await this.repo.createPaymentWithTreasuryTx(
      { tripId: trip.id, date: new Date(dto.date), amount: dto.amount, paymentType, note: dto.note?.trim() || null },
      treasury ? { date: new Date(dto.date), type: txType, cashOut: dto.amount, treasuryId: treasury.id, createdById, note: txNote } : undefined,
    );

    // Legacy: when paying delay and a weightDiffAmount is bundled, create the weight-diff payment too
    if (paymentType === 'delay' && dto.weightDiffAmount && dto.weightDiffAmount > 0) {
      await this.repo.createPaymentWithTreasuryTx(
        { tripId: trip.id, date: new Date(dto.date), amount: dto.weightDiffAmount, paymentType: 'weightDiff', note: 'فرق وزن' },
        treasury ? { date: new Date(dto.date), type: 'driverWeightDiff', cashOut: dto.weightDiffAmount, treasuryId: treasury.id, createdById, note: `فرق وزن (${trip.driverName})` } : undefined,
      );
    }

    return this.findOne(uid);
  }

  async deletePayment(uid: string, payUid: string) {
    const pay = await this.repo.findPaymentByUid(payUid);
    if (!pay) throw new NotFoundException('الدفعة غير موجودة');
    await this.repo.deletePayment(payUid);
    return this.findOne(uid);
  }

  // Also used to CORRECT an already-registered arrival: recomputes delayFee
  // from the (possibly new) arrivalDate and retires/updates/creates the
  // linked delay & weight-diff charge transactions to match.
  async setArrival(uid: string, dto: SetArrivalDto) {
    const trip = await this.findOne(uid) as any;

    const arrival = new Date(dto.arrivalDate);
    const days = daysBetween(trip.departureDate, arrival);
    const cfg = await this.configService.get();
    const delayDays = Math.max(0, days - cfg.delayGraceDays);
    const delayFee = delayDays * cfg.delayFeePerDay;
    const weightDiffAmount = dto.weightDiffAmount ?? trip.weightDiffAmount ?? 0;

    let delayTxId: number | null = trip.delayTxId ?? null;
    let weightDiffTxId: number | null = trip.weightDiffTxId ?? null;

    // بيان العطلة على كشف حساب العميل: عطلة عربية - اسم السائق - (مسمّى العربية)
    const delayNote = `عطلة عربية - ${trip.driverName}${trip.vehicleLabel ? ` - (${trip.vehicleLabel})` : ''}`;

    if (delayTxId && delayFee <= 0) {
      await this.repo.deleteTransaction(delayTxId);
      delayTxId = null;
    } else if (delayTxId && delayFee > 0) {
      // بنحدّث البيان كمان — عشان تعديل الوصول بعد ما اتحط مسمّى للعربية يصحّح السطر القديم
      await this.repo.updateTransactionAmountDate(delayTxId, delayFee, arrival, delayNote);
    } else if (!delayTxId && delayFee > 0 && trip.partyId) {
      const tx = await this.repo.createDelayTx({
        date: arrival,
        type: 'truckDelay',
        debit: delayFee,
        partyId: trip.partyId,
        note: delayNote,
      });
      delayTxId = tx.id;
    }

    if (weightDiffTxId && weightDiffAmount <= 0) {
      await this.repo.deleteTransaction(weightDiffTxId);
      weightDiffTxId = null;
    } else if (weightDiffTxId && weightDiffAmount > 0) {
      await this.repo.updateTransactionAmountDate(weightDiffTxId, weightDiffAmount, arrival);
    } else if (!weightDiffTxId && weightDiffAmount > 0 && trip.partyId) {
      const tx = await this.repo.createDelayTx({
        date: arrival,
        type: 'truckWeightDiff',
        debit: weightDiffAmount,
        partyId: trip.partyId,
        note: `فرق وزن (${trip.driverName})`,
      });
      weightDiffTxId = tx.id;
    }

    return this.repo.update(uid, {
      arrivalDate: arrival,
      delayFee,
      weightDiffAmount,
      delayTxId,
      weightDiffTxId,
    });
  }

  async updateWeightDiff(uid: string, dto: PatchWeightDiffDto) {
    const trip = await this.findOne(uid) as any;
    if (!trip.arrivalDate) throw new BadRequestException('لم يتم تسجيل الوصول بعد');
    const newAmount = dto.amount;
    const weightDiffTxId: number | null = trip.weightDiffTxId ?? null;

    if (weightDiffTxId) {
      await this.repo.updateTransactionById(weightDiffTxId, newAmount);
    } else if (newAmount > 0 && trip.partyId) {
      const tx = await this.repo.createDelayTx({
        date: trip.arrivalDate,
        type: 'truckWeightDiff',
        debit: newAmount,
        partyId: trip.partyId,
        note: `فرق وزن (${trip.driverName})`,
      });
      return this.repo.update(uid, { weightDiffAmount: newAmount, weightDiffTxId: tx.id });
    }

    return this.repo.update(uid, { weightDiffAmount: newAmount });
  }

  async remove(uid: string) {
    const trip = await this.findOne(uid);
    if (trip.arrivalDate) throw new BadRequestException('لا يمكن حذف رحلة مكتملة');
    // احذف حركات الخزينة المرتبطة (ناولون/شاي في الدفعات + التأخير/فرق الوزن) قبل حذف الرحلة،
    // وإلا حذف الرحلة بيكاسكيد الدفعات بس ويسيب حركات الخزينة يتيمة في الخزنة.
    const payments = (trip as any).payments as Array<{ txId: number | null }>;
    for (const p of payments) {
      if (p.txId) await this.repo.deleteTransaction(p.txId);
    }
    if (trip.delayTxId) await this.repo.deleteTransaction(trip.delayTxId);
    if (trip.weightDiffTxId) await this.repo.deleteTransaction(trip.weightDiffTxId);
    return this.repo.remove(uid);
  }
}
