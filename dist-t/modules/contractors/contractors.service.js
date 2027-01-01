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
exports.ContractorsService = exports.CONTRACTOR_PAY_TYPE = exports.CONTRACTOR_TRIP_TYPE = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const settlement_items_repository_1 = require("../settlement/settlement-items.repository");
exports.CONTRACTOR_TRIP_TYPE = 'ناولون مقاول';
exports.CONTRACTOR_PAY_TYPE = 'سداد مقاول';
const DAY = 86400000;
let ContractorsService = class ContractorsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async requireContractor(uid) {
        const p = await this.prisma.party.findFirst({ where: { uid, role: 'CONTRACTOR' } });
        if (!p)
            throw new common_1.NotFoundException('المقاول غير موجود');
        return p;
    }
    async dueOf(partyIds, before) {
        const sums = await this.prisma.transaction.groupBy({
            by: ['partyId'],
            where: { partyId: { in: partyIds }, ...(before ? { date: { lt: before } } : {}) },
            _sum: { debit: true, credit: true },
        });
        return new Map(sums.map((s) => [s.partyId, (s._sum.credit || 0) - (s._sum.debit || 0)]));
    }
    async list() {
        const parties = await this.prisma.party.findMany({
            where: { role: 'CONTRACTOR', hidden: false },
            orderBy: { name: 'asc' },
            select: { id: true, uid: true, name: true, phone: true, note: true, opening: true, _count: { select: { contractorTrips: true } } },
        });
        const due = await this.dueOf(parties.map((p) => p.id));
        return parties.map(({ id, opening, _count, ...p }) => ({
            ...p,
            trips: _count.contractorTrips,
            due: (due.get(id) ?? 0) - (opening || 0),
        }));
    }
    async create(dto) {
        const name = dto.name.trim();
        const dup = await this.prisma.party.findFirst({ where: { name, role: 'CONTRACTOR' } });
        if (dup)
            throw new common_1.ConflictException('يوجد مقاول بنفس الاسم');
        return this.prisma.party.create({
            data: { name, role: 'CONTRACTOR', phone: dto.phone?.trim() || null, note: dto.note?.trim() || null },
            select: { uid: true, name: true },
        });
    }
    async update(uid, dto) {
        const p = await this.requireContractor(uid);
        if (dto.name !== undefined) {
            const dup = await this.prisma.party.findFirst({ where: { name: dto.name.trim(), role: 'CONTRACTOR', NOT: { id: p.id } } });
            if (dup)
                throw new common_1.ConflictException('يوجد مقاول بنفس الاسم');
        }
        return this.prisma.party.update({
            where: { id: p.id },
            data: {
                ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
                ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
                ...(dto.note !== undefined ? { note: dto.note.trim() || null } : {}),
            },
            select: { uid: true, name: true },
        });
    }
    async remove(uid) {
        const p = await this.requireContractor(uid);
        const count = await this.prisma.transaction.count({ where: { partyId: p.id } });
        if (count)
            throw new common_1.BadRequestException('لا يمكن حذف مقاول له نقلات أو دفعات. احذف حركاته أولاً');
        await this.prisma.party.delete({ where: { id: p.id } });
        return { ok: true };
    }
    async statement(uid, q) {
        const p = await this.requireContractor(uid);
        const from = q.from ? new Date(q.from) : undefined;
        const toEnd = q.to ? new Date(new Date(q.to).getTime() + DAY) : undefined;
        const all = await this.dueOf([p.id]);
        const before = from ? (await this.dueOf([p.id], from)).get(p.id) ?? 0 : 0;
        const opening = before - (p.opening || 0);
        const txs = await this.prisma.transaction.findMany({
            where: {
                partyId: p.id,
                ...(from || toEnd ? { date: { ...(from ? { gte: from } : {}), ...(toEnd ? { lt: toEnd } : {}) } } : {}),
            },
            orderBy: [{ date: 'asc' }, { id: 'asc' }],
            select: {
                uid: true, date: true, type: true, debit: true, credit: true, note: true, contractorTripId: true,
                treasury: { select: { uid: true, name: true } },
            },
        });
        const tripIds = [...new Set(txs.map((t) => t.contractorTripId).filter((x) => x != null))];
        const trips = new Map((await this.prisma.contractorTrip.findMany({
            where: { id: { in: tripIds } },
            select: {
                id: true, uid: true, name: true, cartons: true, amount: true, note: true,
                loads: {
                    orderBy: { id: 'asc' },
                    select: { qty: true, amount: true, invoice: { select: { uid: true, no: true } }, product: { select: { uid: true, name: true, unit: true } } },
                },
            },
        })).map((t) => [t.id, t]));
        const rows = [];
        const byTrip = new Map();
        let balance = opening;
        for (const { contractorTripId, ...t } of txs) {
            const trip = contractorTripId != null ? trips.get(contractorTripId) : undefined;
            const existing = contractorTripId != null ? byTrip.get(contractorTripId) : undefined;
            balance += (t.credit || 0) - (t.debit || 0);
            if (existing) {
                existing.credit += t.credit || 0;
                existing.debit += t.debit || 0;
                existing.balance = balance;
                continue;
            }
            const row = {
                ...t,
                contractorTrip: trip ? { uid: trip.uid, name: trip.name, cartons: trip.cartons, amount: trip.amount, note: trip.note, loads: trip.loads } : null,
                balance,
            };
            rows.push(row);
            if (contractorTripId != null)
                byTrip.set(contractorTripId, row);
        }
        return {
            contractor: { uid: p.uid, name: p.name, phone: p.phone, note: p.note },
            due: (all.get(p.id) ?? 0) - (p.opening || 0),
            opening,
            closing: balance,
            totals: {
                freight: rows.reduce((s, r) => s + (r.credit || 0), 0),
                paid: rows.reduce((s, r) => s + (r.debit || 0), 0),
                trips: byTrip.size,
            },
            rows: rows.reverse(),
        };
    }
    async loadedQty(pairs, excludeTripId) {
        if (!pairs.length)
            return new Map();
        const rows = await this.prisma.contractorTripLoad.groupBy({
            by: ['invoiceId', 'productId'],
            where: {
                invoiceId: { in: [...new Set(pairs.map((x) => x.invoiceId))] },
                productId: { in: [...new Set(pairs.map((x) => x.productId))] },
                ...(excludeTripId ? { NOT: { tripId: excludeTripId } } : {}),
            },
            _sum: { qty: true },
        });
        return new Map(rows.map((r) => [`${r.invoiceId}:${r.productId}`, r._sum.qty || 0]));
    }
    async loadable(search, from, to, excludeTripUid) {
        const words = (0, settlement_items_repository_1.normalizeAr)(search ?? '').split(/\s+/).filter(Boolean);
        if (!words.length)
            return [];
        const exclude = excludeTripUid ? await this.prisma.contractorTrip.findUnique({ where: { uid: excludeTripUid }, select: { id: true } }) : null;
        const date = from || to
            ? { date: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lt: new Date(new Date(to).getTime() + DAY) } : {}) } }
            : {};
        const items = await this.prisma.invoiceItem.findMany({
            where: { qty: { gt: 0 }, product: { service: false }, invoice: { kind: 'PURCHASE', fake: false, pending: false, ...date } },
            orderBy: [{ invoice: { date: 'desc' } }, { invoiceId: 'desc' }, { id: 'asc' }],
            select: {
                qty: true, productId: true, invoiceId: true,
                product: { select: { uid: true, name: true, unit: true } },
                invoice: {
                    select: {
                        uid: true, no: true, date: true, party: { select: { name: true } },
                        transactions: { where: { createdById: { not: null } }, select: { createdBy: { select: { name: true } } }, orderBy: { id: 'asc' }, take: 1 },
                    },
                },
            },
        });
        const rows = new Map();
        for (const it of items) {
            const byName = words.every((w) => (0, settlement_items_repository_1.normalizeAr)(it.product.name).includes(w));
            const byNo = words.length === 1 && it.invoice.no === words[0];
            if (!byName && !byNo)
                continue;
            const k = `${it.invoiceId}:${it.productId}`;
            const r = rows.get(k);
            if (r) {
                r.qty += it.qty;
                continue;
            }
            rows.set(k, {
                invoiceId: it.invoice.uid, invoiceNo: it.invoice.no, date: it.invoice.date,
                supplierName: it.invoice.party?.name ?? '', buyer: it.invoice.transactions[0]?.createdBy?.name ?? null,
                productId: it.product.uid, productName: it.product.name, unit: it.product.unit ?? null,
                qty: it.qty, loaded: 0, remaining: 0, _inv: it.invoiceId, _prod: it.productId,
            });
        }
        const list = [...rows.values()].slice(0, 200);
        const loaded = await this.loadedQty(list.map((r) => ({ invoiceId: r._inv, productId: r._prod })), exclude?.id);
        return list.map(({ _inv, _prod, ...r }) => {
            const l = loaded.get(`${_inv}:${_prod}`) ?? 0;
            return { ...r, loaded: l, remaining: Math.max(0, r.qty - l) };
        });
    }
    async resolveLoads(loads, excludeTripId) {
        const merged = new Map();
        for (const l of loads) {
            const k = `${l.invoiceId}:${l.productId}`;
            const prev = merged.get(k);
            merged.set(k, prev ? { ...prev, qty: prev.qty + l.qty } : { ...l });
        }
        const list = [...merged.values()];
        const invoices = await this.prisma.invoice.findMany({
            where: { uid: { in: [...new Set(list.map((l) => l.invoiceId))] }, kind: 'PURCHASE', fake: false, pending: false },
            select: { id: true, uid: true, no: true, items: { select: { qty: true, productId: true, product: { select: { uid: true, name: true } } } } },
        });
        const invByUid = new Map(invoices.map((i) => [i.uid, i]));
        const out = [];
        for (const l of list) {
            const inv = invByUid.get(l.invoiceId);
            if (!inv)
                throw new common_1.BadRequestException('فاتورة الشراء غير موجودة');
            const items = inv.items.filter((it) => it.product.uid === l.productId);
            if (!items.length)
                throw new common_1.BadRequestException(`الصنف غير موجود في فاتورة الشراء #${inv.no}`);
            out.push({
                invoiceId: inv.id, productId: items[0].productId, qty: l.qty, total: items.reduce((s, it) => s + it.qty, 0),
                label: `${items[0].product.name} — فاتورة شراء #${inv.no}`,
            });
        }
        const loaded = await this.loadedQty(out, excludeTripId);
        for (const l of out) {
            const remaining = l.total - (loaded.get(`${l.invoiceId}:${l.productId}`) ?? 0);
            if (l.qty > remaining + 1e-9) {
                throw new common_1.BadRequestException(remaining > 0
                    ? `الكمية المتاحة من ${l.label} هي ${remaining} فقط`
                    : `${l.label} محمّل بالكامل على نقلة سابقة`);
            }
        }
        return out;
    }
    split(amount, loads) {
        const total = loads.reduce((s, l) => s + l.qty, 0);
        let used = 0;
        return loads.map((l, i) => {
            if (i === loads.length - 1)
                return Math.round((amount - used) * 100) / 100;
            const v = Math.round((amount * l.qty / total) * 100) / 100;
            used += v;
            return v;
        });
    }
    async writeLoads(db, trip, loads, userIntId) {
        const shares = this.split(trip.amount, loads);
        for (let i = 0; i < loads.length; i++) {
            const l = loads[i];
            const load = await db.contractorTripLoad.create({
                data: { tripId: trip.id, invoiceId: l.invoiceId, productId: l.productId, qty: l.qty, amount: shares[i] },
            });
            if (!(shares[i] > 0))
                continue;
            await db.transaction.create({
                data: {
                    date: trip.date, type: exports.CONTRACTOR_TRIP_TYPE, partyId: trip.partyId, activity: 'TRADE',
                    credit: shares[i], expAmt: shares[i],
                    freightInvoiceId: l.invoiceId, freightProductId: l.productId,
                    contractorTripId: trip.id, contractorLoadId: load.id,
                    note: `ناولون عربية ${trip.name}: ${l.label}`,
                    ...(userIntId ? { createdById: userIntId } : {}),
                },
            });
        }
    }
    async addTrip(uid, dto, userIntId) {
        const p = await this.requireContractor(uid);
        const loads = await this.resolveLoads(dto.loads);
        const date = new Date(dto.date);
        const name = dto.name.trim();
        return this.prisma.$transaction(async (db) => {
            const trip = await db.contractorTrip.create({
                data: {
                    partyId: p.id, date, name, amount: dto.amount ?? 0, note: dto.note?.trim() || null, createdById: userIntId ?? null,
                    cartons: loads.reduce((s, l) => s + l.qty, 0),
                },
            });
            await this.writeLoads(db, trip, loads, userIntId);
            return { uid: trip.uid };
        });
    }
    async updateTrip(tripUid, dto) {
        const trip = await this.prisma.contractorTrip.findUnique({ where: { uid: tripUid }, include: { loads: { include: { invoice: { select: { uid: true } }, product: { select: { uid: true } } } } } });
        if (!trip)
            throw new common_1.NotFoundException('النقلة غير موجودة');
        const source = dto.loads ?? trip.loads
            .filter((l) => l.invoice && l.product)
            .map((l) => ({ invoiceId: l.invoice.uid, productId: l.product.uid, qty: l.qty }));
        if (!source.length)
            throw new common_1.BadRequestException('حدد حمولة النقلة من فواتير الشراء');
        const loads = await this.resolveLoads(source, trip.id);
        const next = {
            date: dto.date ? new Date(dto.date) : trip.date,
            name: dto.name?.trim() ?? trip.name,
            amount: dto.amount ?? trip.amount,
            note: dto.note !== undefined ? dto.note.trim() || null : trip.note,
            cartons: loads.reduce((s, l) => s + l.qty, 0),
        };
        return this.prisma.$transaction(async (db) => {
            await db.contractorTrip.update({ where: { id: trip.id }, data: next });
            await db.transaction.deleteMany({ where: { contractorTripId: trip.id } });
            await db.contractorTripLoad.deleteMany({ where: { tripId: trip.id } });
            await this.writeLoads(db, { id: trip.id, partyId: trip.partyId, ...next }, loads, trip.createdById);
            return { uid: trip.uid };
        });
    }
    async removeTrip(tripUid) {
        const trip = await this.prisma.contractorTrip.findUnique({ where: { uid: tripUid } });
        if (!trip)
            throw new common_1.NotFoundException('النقلة غير موجودة');
        await this.prisma.contractorTrip.delete({ where: { id: trip.id } });
        return { ok: true };
    }
    async pay(uid, dto, userIntId) {
        const p = await this.requireContractor(uid);
        const treasury = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId } });
        if (!treasury)
            throw new common_1.NotFoundException('الخزنة غير موجودة');
        if (treasury.currency !== 'EGP')
            throw new common_1.BadRequestException('الدفع للمقاول من خزنة بالجنيه فقط');
        const t = await this.prisma.transaction.create({
            data: {
                date: new Date(dto.date), type: exports.CONTRACTOR_PAY_TYPE, partyId: p.id, activity: 'TRADE',
                debit: dto.amount, cashOut: dto.amount, treasuryId: treasury.id,
                note: dto.note?.trim() || `دفعة للمقاول ${p.name}`,
                ...(userIntId ? { createdById: userIntId } : {}),
            },
            select: { uid: true },
        });
        return t;
    }
    async removePayment(txUid) {
        const t = await this.prisma.transaction.findUnique({ where: { uid: txUid }, select: { id: true, type: true, invoiceId: true } });
        if (!t || t.type !== exports.CONTRACTOR_PAY_TYPE)
            throw new common_1.NotFoundException('الدفعة غير موجودة');
        if (t.invoiceId)
            throw new common_1.BadRequestException('الدفعة مسجّلة من فاتورة. عدّلها أو احذفها من الفاتورة');
        await this.prisma.transaction.delete({ where: { id: t.id } });
        return { ok: true };
    }
};
exports.ContractorsService = ContractorsService;
exports.ContractorsService = ContractorsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ContractorsService);
//# sourceMappingURL=contractors.service.js.map