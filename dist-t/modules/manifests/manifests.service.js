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
exports.ManifestsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const vehicle_profit_1 = require("../../common/vehicle-profit");
const crypto_1 = require("crypto");
const cartons_account_1 = require("../../common/cartons-account");
const manifest_costs_1 = require("../../common/manifest-costs");
const loading_account_1 = require("../../common/loading-account");
const doc_link_1 = require("../../common/doc-link");
const manifests_repository_1 = require("./manifests.repository");
const drivers_service_1 = require("../drivers/drivers.service");
const manifest_trip_sync_1 = require("../../common/manifest-trip-sync");
let ManifestsService = class ManifestsService {
    constructor(repo, driversService, prisma) {
        this.repo = repo;
        this.driversService = driversService;
        this.prisma = prisma;
    }
    async shippingGrid(from, to) {
        const valid = (s) => (s && !Number.isNaN(new Date(s).getTime()) ? new Date(s) : undefined);
        const gte = valid(from);
        const toD = valid(to);
        const lt = toD ? new Date(toD.getTime() + 86400000) : undefined;
        const rows = await (0, vehicle_profit_1.computeVehicleProfits)(this.prisma, gte || lt ? { date: { gte, lt } } : {});
        const kinds = ['LOADING', 'SHIFTING', 'EVICTION', 'OTHER'];
        return rows.map((r) => {
            const vehicleLines = r.vehicleExpenses.lines.map((l) => ({ ...l, readOnly: l.auto }));
            const byKind = Object.fromEntries(kinds.map((k) => [k, vehicleLines.filter((l) => l.kind === k)]));
            const freightAsOther = r.freight.lines.map((l) => ({
                id: l.id, date: l.date, category: `ناولون فاتورة #${l.invoiceNo}`, kind: 'OTHER',
                amount: l.amount, note: l.note, treasury: l.treasury, readOnly: true,
            }));
            const col = (lines) => ({ total: lines.reduce((s, l) => s + l.amount, 0), lines });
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
    async addShippingExpense(uid, dto, createdById) {
        if (!(dto.amount > 0))
            throw new common_1.BadRequestException('اكتب المبلغ');
        if (dto.onAccount) {
            if (dto.shipKind !== 'LOADING')
                throw new common_1.BadRequestException('الترحيل على الحساب للتحميل فقط');
            return this.addLoading(uid, { amount: dto.amount, date: dto.date, note: dto.note }, createdById);
        }
        if (dto.shipKind === 'SHIFTING')
            throw new common_1.BadRequestException('الشفتنة تُسجَّل من كشف العربية وتُخصم من رصيد الكراتين');
        if (!dto.treasuryId)
            throw new common_1.BadRequestException('اختر الخزنة');
        const [m, tr] = await Promise.all([
            this.prisma.manifest.findUnique({ where: { uid }, select: { id: true, no: true } }),
            this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true, name: true, currency: true } }),
        ]);
        if (!m)
            throw new common_1.NotFoundException('الكشف غير موجود');
        if (!tr)
            throw new common_1.BadRequestException('اختر الخزنة');
        if (tr.currency !== 'EGP')
            throw new common_1.BadRequestException('مصروف الشحن بالجنيه. اختر خزنة بالجنيه');
        const label = vehicle_profit_1.SHIP_KIND_LABEL[dto.shipKind];
        const tx = await this.prisma.transaction.create({
            data: {
                date: new Date(dto.date), type: vehicle_profit_1.SHIPPING_EXPENSE_TX_TYPE, shipKind: dto.shipKind,
                manifestId: m.id, treasuryId: tr.id, cashOut: dto.amount,
                note: dto.note?.trim() || null,
                ...(createdById ? { createdById } : {}),
            },
            select: { uid: true },
        });
        return { id: tx.uid, summary: `مصروف شحن (${label}) ${dto.amount} ج — عربية ${m.no} من خزينة ${tr.name}` };
    }
    async addLoading(uid, dto, createdById) {
        if (!(dto.amount > 0))
            throw new common_1.BadRequestException('اكتب مبلغ التحميل');
        const m = await this.prisma.manifest.findUnique({ where: { uid }, select: { id: true, no: true } });
        if (!m)
            throw new common_1.NotFoundException('الكشف غير موجود');
        const acc = await (0, loading_account_1.loadingAccount)(this.prisma);
        const tx = await this.prisma.transaction.create({
            data: {
                date: new Date(dto.date), type: vehicle_profit_1.SHIPPING_EXPENSE_TX_TYPE, shipKind: 'LOADING',
                manifestId: m.id, partyId: acc.id, credit: dto.amount, expAmt: dto.amount,
                note: dto.note?.trim() || null,
                ...(createdById ? { createdById } : {}),
            },
            select: { uid: true },
        });
        return { id: tx.uid, summary: `تحميل ${dto.amount} ج — عربية ${m.no} على حساب ${acc.name}` };
    }
    async accountStatement(acc, sign, from, to) {
        const valid = (s) => (s && !Number.isNaN(new Date(s).getTime()) ? new Date(s) : undefined);
        const gte = valid(from);
        const toD = valid(to);
        const lt = toD ? new Date(toD.getTime() + 86400000) : undefined;
        const sum = async (where) => {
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
        const base = -sign * (acc.opening || 0);
        let bal = base + opening;
        const rows = txs.map((t) => {
            bal += sign * ((t.credit || 0) - (t.debit || 0));
            return { ...t, balance: bal };
        });
        return { account: { id: acc.uid, name: acc.name }, opening: base + opening, closing: bal, balance: base + total, rows };
    }
    async loadingStatement(from, to) {
        const s = await this.accountStatement(await (0, loading_account_1.loadingAccount)(this.prisma), 1, from, to);
        return {
            ...s,
            loaded: s.rows.reduce((n, r) => n + (r.credit || 0), 0),
            paid: s.rows.reduce((n, r) => n + (r.debit || 0), 0),
            rows: s.rows.map((t) => ({
                id: t.uid, date: t.date, type: t.type, note: t.note,
                kind: t.type === vehicle_profit_1.SHIPPING_EXPENSE_TX_TYPE ? (t.shipKind === 'SHIFTING' ? 'SHIFTING' : 'LOADING')
                    : t.type === loading_account_1.LOADING_PAY_TYPE ? 'PAYMENT' : 'OTHER',
                auto: !!t.manifestAuto,
                credit: t.credit, debit: t.debit, balance: t.balance,
                treasury: t.treasury?.name ?? null, manifest: t.manifest,
            })),
        };
    }
    async cartonsStatement(from, to) {
        const s = await this.accountStatement(await (0, cartons_account_1.cartonsAccount)(this.prisma), -1, from, to);
        const groups = s.rows.map((r) => r.groupId).filter((g) => !!g);
        const payers = groups.length
            ? await this.prisma.transaction.findMany({ where: { groupId: { in: groups }, type: cartons_account_1.CARTONS_TOPUP_TYPE, credit: { gt: 0 } }, select: { groupId: true, party: { select: { name: true } } } })
            : [];
        const payerOf = new Map(payers.map((p) => [p.groupId, p.party?.name ?? null]));
        const { price } = await (0, manifest_costs_1.lastShiftRates)(this.prisma);
        return {
            ...s, price,
            added: s.rows.reduce((n, r) => n + (r.debit || 0), 0),
            used: s.rows.reduce((n, r) => n + (r.credit || 0), 0),
            rows: s.rows.map((t) => ({
                id: t.uid, date: t.date, type: t.type, note: t.note,
                kind: t.type === cartons_account_1.CARTONS_TOPUP_TYPE ? 'TOPUP' : t.manifestAuto ? 'SHIFTING' : 'OTHER',
                added: t.debit, used: t.credit, balance: t.balance,
                treasury: t.treasury?.name ?? null, payer: t.groupId ? payerOf.get(t.groupId) ?? null : null, manifest: t.manifest,
            })),
        };
    }
    async topupCartons(dto, createdById) {
        if (!(dto.amount > 0))
            throw new common_1.BadRequestException('اكتب المبلغ');
        if (!!dto.treasuryId === !!dto.partyId)
            throw new common_1.BadRequestException('اختر الخزنة، أو العميل أو المورد الذي دفع');
        const acc = await (0, cartons_account_1.cartonsAccount)(this.prisma);
        const base = { date: new Date(dto.date), type: cartons_account_1.CARTONS_TOPUP_TYPE, note: dto.note?.trim() || null, ...(createdById ? { createdById } : {}) };
        if (dto.treasuryId) {
            const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true, name: true, currency: true } });
            if (!tr)
                throw new common_1.BadRequestException('اختر الخزنة');
            if (tr.currency !== 'EGP')
                throw new common_1.BadRequestException('رصيد الكراتين بالجنيه. اختر خزنة بالجنيه');
            const tx = await this.prisma.transaction.create({ data: { ...base, partyId: acc.id, treasuryId: tr.id, debit: dto.amount, cashOut: dto.amount }, select: { uid: true } });
            return { id: tx.uid, summary: `رصيد كراتين ${dto.amount} ج من خزينة ${tr.name}` };
        }
        const p = await this.prisma.party.findUnique({ where: { uid: dto.partyId }, select: { id: true, name: true, role: true, currency: true } });
        if (!p || (p.role !== 'CLIENT' && p.role !== 'SUPPLIER'))
            throw new common_1.BadRequestException('اختر العميل أو المورد');
        if (p.currency !== 'EGP')
            throw new common_1.BadRequestException('رصيد الكراتين بالجنيه. اختر حساباً بالجنيه');
        const groupId = (0, crypto_1.randomUUID)();
        const [tx] = await this.prisma.$transaction([
            this.prisma.transaction.create({ data: { ...base, partyId: acc.id, debit: dto.amount, groupId }, select: { uid: true } }),
            this.prisma.transaction.create({ data: { ...base, note: base.note ?? 'دفع ثمن كراتين لمورد الكراتين', partyId: p.id, credit: dto.amount, groupId } }),
        ]);
        return { id: tx.uid, summary: `رصيد كراتين ${dto.amount} ج دفعه ${p.name}` };
    }
    async removeCartonsTopup(txUid) {
        const t = await this.prisma.transaction.findUnique({ where: { uid: txUid }, select: { id: true, type: true, groupId: true } });
        if (!t || t.type !== cartons_account_1.CARTONS_TOPUP_TYPE)
            throw new common_1.NotFoundException('الحركة غير موجودة. ربما تم حذفها من قبل');
        await this.prisma.transaction.deleteMany({ where: t.groupId ? { groupId: t.groupId } : { id: t.id } });
        return { ok: true, summary: 'حذف رصيد كراتين' };
    }
    async shiftPreview(q) {
        const [inv, deal, m] = await Promise.all([
            q.invoiceId ? this.prisma.invoice.findUnique({ where: { uid: q.invoiceId }, select: { id: true } }) : null,
            q.dealId ? this.prisma.deal.findUnique({ where: { uid: q.dealId }, select: { id: true } }) : null,
            q.manifestId ? this.prisma.manifest.findUnique({ where: { uid: q.manifestId }, select: { id: true } }) : null,
        ]);
        return (0, manifest_costs_1.shiftPreview)(this.prisma, { invoiceId: inv?.id, dealId: deal?.id }, Number(q.load) || 0, m?.id);
    }
    normalizeCosts(dto) {
        if (dto.shiftMode === 'MANUAL' && !((dto.shiftCartons ?? 0) > 0))
            throw new common_1.BadRequestException('اكتب عدد كراتين الشفتنة');
        if (dto.shiftMode === 'MANUAL')
            return dto;
        const { shiftCartons: _ignored, ...rest } = dto;
        return (dto.shiftMode === 'NONE' ? { ...rest, shiftCartons: 0 } : rest);
    }
    async payLoading(dto, createdById) {
        if (!(dto.amount > 0))
            throw new common_1.BadRequestException('اكتب المبلغ');
        const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true, name: true, currency: true } });
        if (!tr)
            throw new common_1.BadRequestException('اختر الخزنة');
        if (tr.currency !== 'EGP')
            throw new common_1.BadRequestException('السداد من خزنة بالجنيه فقط');
        const acc = await (0, loading_account_1.loadingAccount)(this.prisma);
        const tx = await this.prisma.transaction.create({
            data: {
                date: new Date(dto.date), type: loading_account_1.LOADING_PAY_TYPE, partyId: acc.id, treasuryId: tr.id,
                debit: dto.amount, cashOut: dto.amount,
                note: dto.note?.trim() || null,
                ...(createdById ? { createdById } : {}),
            },
            select: { uid: true },
        });
        return { id: tx.uid, summary: `سداد عمالة ${dto.amount} ج من خزينة ${tr.name}` };
    }
    async removeLoadingPayment(txUid) {
        const t = await this.prisma.transaction.findUnique({ where: { uid: txUid }, select: { id: true, type: true, groupId: true } });
        if (!t || t.type !== loading_account_1.LOADING_PAY_TYPE)
            throw new common_1.NotFoundException('السداد غير موجود. ربما تم حذفه من قبل');
        if (t.groupId)
            throw new common_1.BadRequestException('هذه الحركة مرتبطة بحركات أخرى. احذفها من الخزنة');
        await this.prisma.transaction.delete({ where: { id: t.id } });
        return { ok: true, summary: 'حذف سداد عمالة' };
    }
    async removeShippingExpense(txUid) {
        const t = await this.prisma.transaction.findUnique({
            where: { uid: txUid },
            select: { id: true, type: true, manifestId: true, groupId: true, manifestAuto: true, category: { select: { vehicleLink: true } } },
        });
        if (!t)
            throw new common_1.NotFoundException('الحركة غير موجودة. ربما تم حذفها من قبل');
        if (t.manifestAuto)
            throw new common_1.BadRequestException('المبلغ مسجّل من كشف العربية. عدّله من الكشف');
        const allowed = t.manifestId != null && (t.type === vehicle_profit_1.SHIPPING_EXPENSE_TX_TYPE || (t.type.startsWith('مصروف') && !!t.category?.vehicleLink));
        if (!allowed)
            throw new common_1.BadRequestException('هذه الحركة ليست مصروفاً على عربية. احذفها من شاشتها');
        if (t.groupId)
            throw new common_1.BadRequestException('هذه الحركة مرتبطة بحركات أخرى. احذفها من الخزنة');
        await this.prisma.transaction.delete({ where: { id: t.id } });
        return { ok: true, summary: 'حذف مصروف شحن' };
    }
    async shipping(uid) {
        const [row] = await (0, vehicle_profit_1.computeVehicleProfits)(this.prisma, { uid });
        if (!row)
            throw new common_1.NotFoundException('الكشف غير موجود');
        return row;
    }
    async assignCharge(uid, chargeUid, assign) {
        const m = await this.prisma.manifest.findUnique({ where: { uid }, select: { id: true, invoiceId: true, dealId: true } });
        if (!m)
            throw new common_1.NotFoundException('الكشف غير موجود');
        const dc = await this.prisma.dealCharge.findUnique({ where: { uid: chargeUid }, select: { id: true, dealId: true, manifestId: true } });
        if (dc) {
            if (dc.dealId !== m.dealId)
                throw new common_1.BadRequestException('البند ليس على عملية هذه العربية');
            if (!assign && dc.manifestId !== m.id)
                throw new common_1.BadRequestException('البند غير مربوط بهذه العربية');
            await this.prisma.dealCharge.update({ where: { id: dc.id }, data: { manifestId: assign ? m.id : null } });
            return { ok: true };
        }
        const c = await this.prisma.invoiceCharge.findUnique({ where: { uid: chargeUid }, select: { id: true, invoiceId: true, manifestId: true } });
        if (!c)
            throw new common_1.NotFoundException('البند غير موجود');
        if (c.invoiceId !== m.invoiceId)
            throw new common_1.BadRequestException('البند ليس على فاتورة هذه العربية');
        if (!assign && c.manifestId !== m.id)
            throw new common_1.BadRequestException('البند غير مربوط بهذه العربية');
        await this.prisma.invoiceCharge.update({ where: { id: c.id }, data: { manifestId: assign ? m.id : null } });
        return { ok: true };
    }
    findAll(q) { return this.repo.findAll(q); }
    async findOne(id) {
        const m = await this.repo.findOne(id);
        if (!m)
            return m;
        const { transactions, clearingAgentParty, ...rest } = m;
        const total = (transactions ?? []).reduce((s, t) => s + (t.credit || 0), 0);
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
    findForParty(partyUid) { return this.repo.findForParty(partyUid); }
    async create(dto, createdById) {
        dto = this.normalizeCosts(dto);
        if (dto.invoiceId && dto.dealId)
            throw new common_1.BadRequestException('اربط الكشف بفاتورة أو بعملية بيع خارجي، وليس الاثنين');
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
            }).catch(() => { });
        }
        await (0, manifest_trip_sync_1.autoPairManifest)(this.prisma, manifest.id);
        await (0, manifest_costs_1.syncManifestCosts)(this.prisma, manifest.id, createdById);
        return manifest;
    }
    async peekNextNo(clientName) {
        return { no: await this.repo.nextNoForClient(clientName) };
    }
    async update(id, dto, createdById) {
        dto = this.normalizeCosts(dto);
        if (dto.invoiceId && dto.dealId)
            throw new common_1.BadRequestException('اربط الكشف بفاتورة أو بعملية بيع خارجي، وليس الاثنين');
        const touchesDoc = dto.invoiceId !== undefined || dto.dealId !== undefined;
        const cur = await this.prisma.manifest.findUnique({
            where: { uid: id },
            select: {
                id: true, vehicleSource: true, _count: { select: { driverTrips: true } },
                invoiceId: true, dealId: true, clientName: true, invoice: { select: { uid: true } }, deal: { select: { uid: true } },
            },
        });
        if (!cur)
            throw new common_1.NotFoundException('الكشف غير موجود');
        const prev = { invoiceId: cur.invoiceId, dealId: cur.dealId, clientName: cur.clientName };
        const clientChanged = dto.clientName !== undefined && dto.clientName.trim() !== cur.clientName.trim();
        const docChanged = (dto.invoiceId !== undefined && (dto.invoiceId || null) !== (cur.invoice?.uid ?? null))
            || (dto.dealId !== undefined && (dto.dealId || null) !== (cur.deal?.uid ?? null));
        if (clientChanged || docChanged)
            await this.assertDocForClient(dto, cur.clientName);
        if (docChanged) {
            await this.assertDocFree(dto, { id: cur.id, ours: (dto.vehicleSource ?? cur.vehicleSource) === 'OURS', hasTrip: cur._count.driverTrips > 0 });
        }
        const manifest = await this.repo.update(id, dto);
        if (touchesDoc)
            await (0, manifest_trip_sync_1.syncManifestTrips)(this.prisma, manifest.id, prev);
        await (0, manifest_trip_sync_1.propagateManifestEdit)(this.prisma, manifest.id, prev);
        const touchesDriver = ['driverName', 'vehicleNo', 'vehicleLabel', 'trailerNo'].some((k) => dto[k] !== undefined);
        if (touchesDriver)
            await (0, manifest_trip_sync_1.copyManifestToTrip)(this.prisma, manifest.id);
        if (dto.driverName?.trim()) {
            this.driversService.upsertByName(dto.driverName.trim(), {
                nationalId: dto.driverNID || undefined,
                phone: dto.driverPhone || undefined,
                vehicleNo: dto.vehicleNo || undefined,
                vehicleLabel: dto.vehicleLabel || undefined,
                trailerNo: dto.trailerNo || undefined,
            }).catch(() => { });
        }
        await (0, manifest_trip_sync_1.autoPairManifest)(this.prisma, manifest.id);
        await (0, manifest_costs_1.syncManifestCosts)(this.prisma, manifest.id, createdById);
        if (docChanged && (prev.invoiceId != null || prev.dealId != null))
            await (0, manifest_costs_1.syncDocCosts)(this.prisma, prev, createdById);
        return manifest;
    }
    async assertDocFree(dto, me) {
        const select = { no: true, ...doc_link_1.HOLDERS };
        const doc = dto.invoiceId
            ? await this.prisma.invoice.findUnique({ where: { uid: dto.invoiceId }, select })
            : dto.dealId ? await this.prisma.deal.findUnique({ where: { uid: dto.dealId }, select }) : null;
        const by = doc && (0, doc_link_1.takenForManifest)(doc, me);
        if (by)
            throw new common_1.BadRequestException(`${dto.invoiceId ? 'الفاتورة' : 'عملية البيع الخارجي'} رقم ${doc.no} مربوطة بالفعل: ${by}. فك الربط هناك أولاً`);
    }
    async linkedDocs(clientName, manifestUid) {
        const name = clientName?.trim();
        if (!name)
            return [];
        const cur = manifestUid
            ? await this.prisma.manifest.findUnique({ where: { uid: manifestUid }, select: { id: true, vehicleSource: true, _count: { select: { driverTrips: true } } } })
            : null;
        const me = { id: cur?.id ?? null, ours: (cur?.vehicleSource ?? 'OURS') === 'OURS', hasTrip: !!cur?._count.driverTrips };
        const linked = { OR: [{ manifests: { some: {} } }, { driverTrip: { isNot: null } }] };
        const select = { uid: true, ...doc_link_1.HOLDERS };
        const [invoices, deals] = await Promise.all([
            this.prisma.invoice.findMany({ where: { party: { name }, ...linked }, select }),
            this.prisma.deal.findMany({ where: { client: { name }, ...linked }, select }),
        ]);
        return [
            ...invoices.map((d) => ({ docId: d.uid, type: 'invoice', by: (0, doc_link_1.takenForManifest)(d, me) })),
            ...deals.map((d) => ({ docId: d.uid, type: 'deal', by: (0, doc_link_1.takenForManifest)(d, me) })),
        ].filter((d) => d.by);
    }
    async assertDocForClient(dto, prevClient) {
        const client = (dto.clientName ?? prevClient).trim();
        if (dto.invoiceId) {
            const inv = await this.prisma.invoice.findUnique({ where: { uid: dto.invoiceId }, select: { no: true, party: { select: { name: true } } } });
            if (!inv)
                throw new common_1.NotFoundException('الفاتورة غير موجودة');
            if (inv.party && inv.party.name.trim() !== client)
                throw new common_1.BadRequestException(`الفاتورة رقم ${inv.no} ليست للعميل ${client}`);
        }
        if (dto.dealId) {
            const deal = await this.prisma.deal.findUnique({ where: { uid: dto.dealId }, select: { no: true, client: { select: { name: true } } } });
            if (!deal)
                throw new common_1.NotFoundException('العملية غير موجودة');
            if (deal.client && deal.client.name.trim() !== client)
                throw new common_1.BadRequestException(`عملية البيع الخارجي رقم ${deal.no} ليست للعميل ${client}`);
        }
    }
    async remove(id) {
        const doc = await this.prisma.manifest.findUnique({ where: { uid: id }, select: { invoiceId: true, dealId: true } });
        const res = await this.repo.remove(id);
        if (doc && (doc.invoiceId != null || doc.dealId != null))
            await (0, manifest_costs_1.syncDocCosts)(this.prisma, doc);
        return res;
    }
};
exports.ManifestsService = ManifestsService;
exports.ManifestsService = ManifestsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [manifests_repository_1.ManifestsRepository,
        drivers_service_1.DriversService,
        prisma_service_1.PrismaService])
], ManifestsService);
//# sourceMappingURL=manifests.service.js.map