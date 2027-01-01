"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DriverTripsService = void 0;
const common_1 = require("@nestjs/common");
const driver_trips_repository_1 = require("./driver-trips.repository");
const drivers_service_1 = require("../drivers/drivers.service");
const config_service_1 = require("../config/config.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const doc_link_1 = require("../../common/doc-link");
const manifest_trip_sync_1 = require("../../common/manifest-trip-sync");
function daysBetween(from, to) {
    return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}
function tripMargin(invoice, agreedFreight) {
    const lines = [
        ...(invoice?.charges ?? []).map((c) => ({ name: c.chargeType?.name ?? '—', total: c.qty * c.price })),
        ...(invoice?.items ?? []).map((it) => ({ name: it.product?.name ?? '—', total: it.qty * it.price })),
    ];
    const collected = lines.reduce((s, l) => s + l.total, 0);
    return { collectedFreight: collected, collectedLines: lines, tripProfit: collected - agreedFreight };
}
let DriverTripsService = class DriverTripsService {
    constructor(repo, driversService, configService, prisma) {
        this.repo = repo;
        this.driversService = driversService;
        this.configService = configService;
        this.prisma = prisma;
    }
    async create(dto, createdById) {
        let manifestId = null;
        if (dto.manifestId) {
            const m = await this.repo.findManifestByUid(dto.manifestId);
            if (!m)
                throw new common_1.NotFoundException('الكشف غير موجود');
            manifestId = m.id;
        }
        let partyId = null;
        let resolvedClientName = dto.clientName?.trim() || '';
        if (dto.partyId) {
            const p = await this.repo.findPartyByUid(dto.partyId);
            if (p) {
                partyId = p.id;
                if (!resolvedClientName)
                    resolvedClientName = p.name;
            }
        }
        if (!resolvedClientName)
            throw new common_1.BadRequestException('يجب تحديد العميل');
        if ((dto.initialPaid || 0) > 0 && !dto.initialPaidTreasuryId)
            throw new common_1.BadRequestException('اختر الخزنة التي تخرج منها الدفعة المقدمة');
        if ((dto.teaMoney || 0) > 0 && !dto.teaTreasuryId)
            throw new common_1.BadRequestException('اختر الخزنة التي يخرج منها شاي السائق');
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
        this.driversService.upsertByName(dto.driverName.trim(), {
            vehicleNo: dto.vehicleNo?.trim() || undefined,
            vehicleLabel: dto.vehicleLabel?.trim() || undefined,
            trailerNo: dto.trailerNo?.trim() || undefined,
        }).catch(() => { });
        if (dto.initialPaid && dto.initialPaid > 0) {
            if (dto.initialPaid > dto.agreedFreight + 0.001)
                throw new common_1.BadRequestException(`الدفعة المقدمة (${dto.initialPaid}) أكبر من الناولون المتفق عليه (${dto.agreedFreight})`);
            const treasury = dto.initialPaidTreasuryId ? await this.repo.findTreasuryByUid(dto.initialPaidTreasuryId) : null;
            await this.repo.createPaymentWithTreasuryTx({
                tripId: trip.id,
                date: new Date(dto.departureDate),
                amount: dto.initialPaid,
                paymentType: 'freight',
                note: dto.initialPaidNote?.trim() || 'دفعة أولى',
            }, treasury ? {
                date: new Date(dto.departureDate),
                type: 'driverFreight',
                cashOut: dto.initialPaid,
                treasuryId: treasury.id,
                createdById,
                note: `دفعة أولى ناولون (${dto.driverName.trim()})`,
            } : undefined);
        }
        if (dto.teaMoney && dto.teaMoney > 0) {
            const treasury = dto.teaTreasuryId ? await this.repo.findTreasuryByUid(dto.teaTreasuryId) : null;
            await this.repo.createPaymentWithTreasuryTx({
                tripId: trip.id,
                date: new Date(dto.departureDate),
                amount: dto.teaMoney,
                paymentType: 'tea',
                note: 'شاي سائق',
            }, treasury ? {
                date: new Date(dto.departureDate),
                type: 'driverTea',
                cashOut: dto.teaMoney,
                treasuryId: treasury.id,
                createdById,
                note: `شاي سائق (${dto.driverName.trim()})`,
            } : undefined);
        }
        if (manifestId) {
            await (0, manifest_trip_sync_1.syncManifestTrips)(this.prisma, manifestId);
            await (0, manifest_trip_sync_1.copyTripToManifest)(this.prisma, trip.id);
        }
        else
            await (0, manifest_trip_sync_1.autoPairTrip)(this.prisma, trip.id);
        return this.findOne(trip.uid);
    }
    async findAll(filters) {
        const trips = await this.repo.findAll();
        const enriched = trips.map((t) => {
            const payments = t.payments;
            const totalFreightPaid = payments.filter((p) => p.paymentType === 'freight').reduce((s, p) => s + p.amount, 0);
            const totalDelayPaid = payments.filter((p) => p.paymentType === 'delay').reduce((s, p) => s + p.amount, 0);
            const totalAdvancePaid = payments.filter((p) => p.paymentType === 'advance').reduce((s, p) => s + p.amount, 0);
            const totalWeightDiffPaid = payments.filter((p) => p.paymentType === 'weightDiff').reduce((s, p) => s + p.amount, 0);
            const remainingFreight = Math.max(0, t.agreedFreight - totalFreightPaid);
            const remainingDelay = Math.max(0, (t.delayFee ?? 0) - totalDelayPaid - totalAdvancePaid);
            const remainingWeightDiff = Math.max(0, (t.weightDiffAmount ?? 0) - totalWeightDiffPaid);
            const trulyClosed = !!t.arrivalDate && remainingDelay === 0 && remainingWeightDiff === 0;
            return {
                ...t, totalFreightPaid, totalDelayPaid, totalAdvancePaid, totalWeightDiffPaid,
                remainingFreight, remainingDelay, remainingWeightDiff, trulyClosed,
                ...tripMargin(t.invoice ?? t.deal, t.agreedFreight),
            };
        });
        let result = enriched;
        if (filters.status === 'open')
            result = enriched.filter((t) => !t.arrivalDate || t.remainingDelay > 0 || t.remainingWeightDiff > 0);
        if (filters.status === 'closed')
            result = enriched.filter((t) => t.trulyClosed);
        if (filters.pendingBalance)
            result = result.filter((t) => t.remainingFreight > 0 || t.remainingDelay > 0 || t.remainingWeightDiff > 0);
        return result;
    }
    async findOne(uid) {
        const trip = await this.repo.findByUid(uid);
        if (!trip)
            throw new common_1.NotFoundException('كشف السائق غير موجود');
        return { ...trip, ...tripMargin(trip.invoice ?? trip.deal, trip.agreedFreight) };
    }
    async invoiceCandidates(uid) {
        const trip = await this.repo.findByUid(uid);
        if (!trip)
            throw new common_1.NotFoundException('كشف السائق غير موجود');
        if (!trip.partyId)
            return [];
        const [invoices, deals] = await Promise.all([
            this.repo.candidateInvoices(trip.partyId, trip.invoiceId ?? null),
            this.repo.candidateDeals(trip.partyId, trip.dealId ?? null),
        ]);
        const free = (d) => !(0, doc_link_1.takenForTrip)(d, { id: trip.id, manifestId: trip.manifestId });
        const strip = ({ manifests: _m, driverTrip: _t, ...d }) => d;
        return [
            ...invoices.filter(free).map(strip).map((i) => ({ ...i, type: 'invoice' })),
            ...deals.filter(free).map(strip).map((d) => ({ ...d, items: [], type: 'deal' })),
        ].sort((a, b) => b.date.getTime() - a.date.getTime());
    }
    async linkInvoice(uid, invoiceUid, dealUid = null) {
        const trip = await this.repo.findByUid(uid);
        if (!trip)
            throw new common_1.NotFoundException('كشف السائق غير موجود');
        const prev = { invoiceId: trip.invoiceId ?? null, dealId: trip.dealId ?? null };
        const res = await this.linkInvoiceRaw(uid, trip, invoiceUid, dealUid);
        await (0, manifest_trip_sync_1.syncTripDocToManifest)(this.prisma, trip.id, prev);
        return res;
    }
    async linkInvoiceRaw(uid, trip, invoiceUid, dealUid) {
        if (!invoiceUid && !dealUid)
            return this.repo.update(uid, { invoiceId: null, dealId: null });
        if (dealUid) {
            const deal = await this.repo.findDealByUid(dealUid);
            if (!deal)
                throw new common_1.NotFoundException('عملية البيع الخارجي غير موجودة');
            if (trip.partyId && deal.clientId !== trip.partyId) {
                throw new common_1.BadRequestException('العملية ليست لنفس عميل الرحلة');
            }
            const by = (0, doc_link_1.takenForTrip)(deal, trip);
            if (by)
                throw new common_1.BadRequestException(`عملية البيع الخارجي رقم ${deal.no} مربوطة بالفعل: ${by}. فك الربط هناك أولاً`);
            await this.assertManifestFollows(trip, { dealId: deal.id });
            return this.repo.update(uid, { dealId: deal.id, invoiceId: null });
        }
        const invoice = await this.repo.findInvoiceByUid(invoiceUid);
        if (!invoice)
            throw new common_1.NotFoundException('الفاتورة غير موجودة');
        if (invoice.kind !== 'SALE')
            throw new common_1.BadRequestException('الربط يكون بفاتورة بيع فقط');
        if (trip.partyId && invoice.partyId !== trip.partyId) {
            throw new common_1.BadRequestException('الفاتورة ليست لنفس عميل الرحلة');
        }
        const by = (0, doc_link_1.takenForTrip)(invoice, trip);
        if (by)
            throw new common_1.BadRequestException(`الفاتورة رقم ${invoice.no} مربوطة بالفعل: ${by}. فك الربط هناك أولاً`);
        await this.assertManifestFollows(trip, { invoiceId: invoice.id });
        return this.repo.update(uid, { invoiceId: invoice.id, dealId: null });
    }
    async assertManifestFollows(trip, next) {
        if (!trip.manifestId)
            return;
        const m = await this.prisma.manifest.findUnique({
            where: { id: trip.manifestId },
            select: { no: true, invoiceId: true, dealId: true, invoice: { select: { no: true } }, deal: { select: { no: true } } },
        });
        if (!m || !(0, doc_link_1.hasDoc)(m) || (0, doc_link_1.sameDoc)(m, next) || (0, doc_link_1.sameDoc)(m, trip))
            return;
        const cur = m.invoice ? `الفاتورة رقم ${m.invoice.no}` : `البيع الخارجي رقم ${m.deal?.no}`;
        throw new common_1.BadRequestException(`كشف العربية رقم ${m.no} مربوط بمستند آخر: ${cur}. غيّر الربط من كشف العربية`);
    }
    async update(uid, dto) {
        const before = await this.findOne(uid);
        if (dto.agreedFreight !== undefined) {
            const paid = (before.payments ?? [])
                .filter((p) => (p.paymentType ?? 'freight') === 'freight')
                .reduce((s, p) => s + (Number(p.amount) || 0), 0);
            if (dto.agreedFreight + 0.005 < paid) {
                throw new common_1.BadRequestException(`المدفوع للسائق ${paid.toLocaleString('en-US')} أكبر من الناولون الجديد. احذف الدفعة الزائدة أولاً`);
            }
        }
        let manifestId = undefined;
        if ('manifestId' in dto) {
            if (!dto.manifestId) {
                manifestId = null;
            }
            else {
                const m = await this.repo.findManifestByUid(dto.manifestId);
                if (!m)
                    throw new common_1.NotFoundException('الكشف مش موجود');
                if (m.vehicleSource !== 'OURS') {
                    throw new common_1.BadRequestException(`كشف رقم ${m.no} خروجه من مكتب شحن — مالوش كشف سائق عندنا`);
                }
                if (m.id !== before.manifestId && (0, doc_link_1.hasDoc)(before)) {
                    if ((0, doc_link_1.hasDoc)(m) && !(0, doc_link_1.sameDoc)(m, before)) {
                        throw new common_1.BadRequestException(`كشف رقم ${m.no} مربوط بفاتورة غير فاتورة الرحلة. فك ربط إحداهما أولاً`);
                    }
                    const holder = await this.prisma.manifest.findFirst({
                        where: { id: { not: m.id }, ...(before.invoiceId != null ? { invoiceId: before.invoiceId } : { dealId: before.dealId }) },
                        select: { no: true },
                    });
                    if (holder)
                        throw new common_1.BadRequestException(`فاتورة الرحلة مربوطة بكشف العربية رقم ${holder.no}. فك الربط هناك أولاً`);
                }
                manifestId = m.id;
            }
        }
        let partyId = undefined;
        if ('partyId' in dto) {
            if (!dto.partyId) {
                partyId = null;
            }
            else {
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
        if (manifestId) {
            await (0, manifest_trip_sync_1.syncPairDocs)(this.prisma, manifestId, updated.id);
            await (0, manifest_trip_sync_1.copyTripToManifest)(this.prisma, updated.id);
        }
        else if (manifestId === undefined) {
            await (0, manifest_trip_sync_1.autoPairTrip)(this.prisma, updated.id);
            const touchesDriver = ['driverName', 'vehicleNo', 'vehicleLabel', 'trailerNo'].some((k) => dto[k] !== undefined);
            if (touchesDriver)
                await (0, manifest_trip_sync_1.copyTripToManifest)(this.prisma, updated.id);
        }
        if (partyId && partyId !== before.partyId) {
            const ids = [before.delayTxId, before.weightDiffTxId].filter((x) => x != null);
            if (ids.length)
                await this.prisma.transaction.updateMany({ where: { id: { in: ids } }, data: { partyId } });
        }
        const departed = dto.departureDate !== undefined && new Date(dto.departureDate).getTime() !== new Date(before.departureDate).getTime();
        if (departed && before.arrivalDate) {
            return this.setArrival(uid, { arrivalDate: new Date(before.arrivalDate).toISOString(), weightDiffAmount: before.weightDiffAmount });
        }
        return updated;
    }
    async addPayment(uid, dto, createdById) {
        const trip = await this.findOne(uid);
        const paymentType = dto.paymentType === 'delay' ? 'delay'
            : dto.paymentType === 'weightDiff' ? 'weightDiff'
                : dto.paymentType === 'advance' ? 'advance'
                    : 'freight';
        const payments = trip.payments;
        if (paymentType === 'freight') {
            const totalFreightPaid = payments.filter((p) => p.paymentType === 'freight').reduce((s, p) => s + p.amount, 0);
            const remaining = trip.agreedFreight - totalFreightPaid;
            if (dto.amount > remaining + 0.001)
                throw new common_1.BadRequestException(`المبلغ (${dto.amount}) أكبر من الناولون المتبقي (${remaining})`);
        }
        if (paymentType === 'delay') {
            const totalDelayPaid = payments.filter((p) => p.paymentType === 'delay').reduce((s, p) => s + p.amount, 0);
            const totalAdvance = payments.filter((p) => p.paymentType === 'advance').reduce((s, p) => s + p.amount, 0);
            const remaining = (trip.delayFee ?? 0) - totalDelayPaid - totalAdvance;
            if (dto.amount > remaining + 0.001)
                throw new common_1.BadRequestException(`المبلغ (${dto.amount}) أكبر من العطلة المتبقية (${remaining})`);
        }
        if (paymentType === 'weightDiff') {
            const totalWdPaid = payments.filter((p) => p.paymentType === 'weightDiff').reduce((s, p) => s + p.amount, 0);
            const remaining = (trip.weightDiffAmount ?? 0) - totalWdPaid;
            if (dto.amount > remaining + 0.001)
                throw new common_1.BadRequestException(`المبلغ (${dto.amount}) أكبر من فرق الوزن المتبقي (${remaining})`);
        }
        if (dto.supplierId) {
            if (paymentType !== 'freight')
                throw new common_1.BadRequestException('الخصم على حساب مورد متاح لدفعات الناولون فقط');
            const supplier = await this.prisma.party.findUnique({ where: { uid: dto.supplierId }, select: { id: true, name: true, role: true, currency: true } });
            if (!supplier)
                throw new common_1.NotFoundException('المورد غير موجود');
            if (supplier.role !== 'SUPPLIER')
                throw new common_1.BadRequestException(`${supplier.name} غير مسجل كمورد`);
            if (supplier.currency === 'USD')
                throw new common_1.BadRequestException('لا يمكن إضافة ناولون بالجنيه على حساب مورد بالدولار');
            const vehicle = [trip.vehicleNo, trip.trailerNo].filter(Boolean).join(' / ');
            await this.repo.createPaymentWithTreasuryTx({ tripId: trip.id, date: new Date(dto.date), amount: dto.amount, paymentType, note: dto.note?.trim() || `على حساب المورد ${supplier.name}` }, {
                date: new Date(dto.date), type: 'ناولون سائق على مورد', partyId: supplier.id, credit: dto.amount, activity: 'SHIPPING', createdById,
                note: dto.note?.trim() || `ناولون السائق ${trip.driverName}${vehicle ? ` — ${vehicle}` : ''} — عميل ${trip.clientName}`,
            });
            return this.findOne(uid);
        }
        let treasury = null;
        if (dto.treasuryId) {
            treasury = await this.repo.findTreasuryByUid(dto.treasuryId);
        }
        if (!treasury)
            throw new common_1.BadRequestException('اختر الخزنة التي يخرج منها المبلغ');
        const txType = paymentType === 'delay' ? 'driverDelay' : paymentType === 'weightDiff' ? 'driverWeightDiff' : paymentType === 'advance' ? 'driverAdvance' : 'driverFreight';
        const txNote = dto.note?.trim() || (paymentType === 'delay' ? `دفع عطلة (${trip.driverName})` : paymentType === 'weightDiff' ? `دفع فرق وزن (${trip.driverName})` : paymentType === 'advance' ? `سلفة (${trip.driverName})` : `دفع ناولون (${trip.driverName})`);
        await this.repo.createPaymentWithTreasuryTx({ tripId: trip.id, date: new Date(dto.date), amount: dto.amount, paymentType, note: dto.note?.trim() || null }, treasury ? { date: new Date(dto.date), type: txType, cashOut: dto.amount, treasuryId: treasury.id, createdById, note: txNote } : undefined);
        if (paymentType === 'delay' && dto.weightDiffAmount && dto.weightDiffAmount > 0) {
            await this.repo.createPaymentWithTreasuryTx({ tripId: trip.id, date: new Date(dto.date), amount: dto.weightDiffAmount, paymentType: 'weightDiff', note: 'فرق وزن' }, treasury ? { date: new Date(dto.date), type: 'driverWeightDiff', cashOut: dto.weightDiffAmount, treasuryId: treasury.id, createdById, note: `فرق وزن (${trip.driverName})` } : undefined);
        }
        return this.findOne(uid);
    }
    async deletePayment(uid, payUid) {
        const pay = await this.repo.findPaymentByUid(payUid);
        if (!pay)
            throw new common_1.NotFoundException('الدفعة غير موجودة');
        await this.repo.deletePayment(payUid);
        return this.findOne(uid);
    }
    async setArrival(uid, dto) {
        const trip = await this.findOne(uid);
        const arrival = new Date(dto.arrivalDate);
        const days = daysBetween(trip.departureDate, arrival);
        const cfg = await this.configService.get();
        const delayDays = Math.max(0, days - cfg.delayGraceDays);
        const delayFee = delayDays * cfg.delayFeePerDay;
        const weightDiffAmount = dto.weightDiffAmount ?? trip.weightDiffAmount ?? 0;
        let delayTxId = trip.delayTxId ?? null;
        let weightDiffTxId = trip.weightDiffTxId ?? null;
        const delayNote = `عطلة عربية - ${trip.driverName}${trip.vehicleLabel ? ` - (${trip.vehicleLabel})` : ''}`;
        if (delayTxId && delayFee <= 0) {
            await this.repo.deleteTransaction(delayTxId);
            delayTxId = null;
        }
        else if (delayTxId && delayFee > 0) {
            await this.repo.updateTransactionAmountDate(delayTxId, delayFee, arrival, delayNote);
        }
        else if (!delayTxId && delayFee > 0 && trip.partyId) {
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
        }
        else if (weightDiffTxId && weightDiffAmount > 0) {
            await this.repo.updateTransactionAmountDate(weightDiffTxId, weightDiffAmount, arrival);
        }
        else if (!weightDiffTxId && weightDiffAmount > 0 && trip.partyId) {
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
    async updateWeightDiff(uid, dto) {
        const trip = await this.findOne(uid);
        if (!trip.arrivalDate)
            throw new common_1.BadRequestException('لم يتم تسجيل الوصول بعد');
        const newAmount = dto.amount;
        const weightDiffTxId = trip.weightDiffTxId ?? null;
        if (weightDiffTxId) {
            await this.repo.updateTransactionById(weightDiffTxId, newAmount);
        }
        else if (newAmount > 0 && trip.partyId) {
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
    async remove(uid) {
        const trip = await this.findOne(uid);
        if (trip.arrivalDate)
            throw new common_1.BadRequestException('لا يمكن حذف رحلة مكتملة');
        const payments = trip.payments;
        for (const p of payments) {
            if (p.txId)
                await this.repo.deleteTransaction(p.txId);
        }
        if (trip.delayTxId)
            await this.repo.deleteTransaction(trip.delayTxId);
        if (trip.weightDiffTxId)
            await this.repo.deleteTransaction(trip.weightDiffTxId);
        return this.repo.remove(uid);
    }
};
exports.DriverTripsService = DriverTripsService;
exports.DriverTripsService = DriverTripsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [driver_trips_repository_1.DriverTripsRepository,
        drivers_service_1.DriversService,
        config_service_1.AppConfigService,
        prisma_service_1.PrismaService])
], DriverTripsService);
//# sourceMappingURL=driver-trips.service.js.map