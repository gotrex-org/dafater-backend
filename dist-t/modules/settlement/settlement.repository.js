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
exports.SettlementRepository = exports.DEPOSIT_TX_TYPE = void 0;
const common_1 = require("@nestjs/common");
const agent_rate_1 = require("../../common/agent-rate");
const usd_fifo_1 = require("../../common/usd-fifo");
const prisma_service_1 = require("../../prisma/prisma.service");
exports.DEPOSIT_TX_TYPE = 'USD_OUT';
const PARTNER_INCLUDE = {
    suppliers: { include: { supplier: { select: { id: true, uid: true, name: true, currency: true } } } },
    user: { select: { uid: true, name: true, username: true } },
};
const LIST_INCLUDE = {
    supplier: { select: { uid: true, name: true } },
    items: {
        include: { product: { select: { uid: true, name: true, unit: true } } },
        orderBy: { product: { name: 'asc' } },
    },
};
let SettlementRepository = class SettlementRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    partners() {
        return this.prisma.partner.findMany({
            include: PARTNER_INCLUDE,
            orderBy: [{ active: 'desc' }, { name: 'asc' }],
        });
    }
    partnersForUser(userId) {
        return this.prisma.partner.findMany({
            where: { userId },
            include: PARTNER_INCLUDE,
            orderBy: { name: 'asc' },
        });
    }
    async partnerByUid(uid) {
        const partner = await this.prisma.partner.findUnique({ where: { uid }, include: PARTNER_INCLUDE });
        if (!partner)
            throw new common_1.NotFoundException('هذا الاسم غير موجود في التصفية');
        return partner;
    }
    createPartner(data) {
        return this.prisma.partner.create({ data: data, include: PARTNER_INCLUDE });
    }
    updatePartner(id, data) {
        return this.prisma.partner.update({ where: { id }, data, include: PARTNER_INCLUDE });
    }
    deletePartner(id) {
        return this.prisma.partner.delete({ where: { id } });
    }
    async findPartyByUid(uid) {
        const party = await this.prisma.party.findUnique({
            where: { uid },
            select: { id: true, uid: true, name: true, currency: true },
        });
        if (!party)
            throw new common_1.NotFoundException('الطرف غير موجود');
        return party;
    }
    async findUserByUid(uid) {
        const user = await this.prisma.user.findUnique({ where: { uid }, select: { id: true, uid: true, name: true } });
        if (!user)
            throw new common_1.NotFoundException('المستخدم غير موجود');
        return user;
    }
    priceLists(supplierIds) {
        return this.prisma.supplierPriceList.findMany({
            where: { supplierId: { in: supplierIds } },
            include: LIST_INCLUDE,
            orderBy: { weekStart: 'asc' },
        });
    }
    overlappingList(supplierId, start, end, exceptUid) {
        return this.prisma.supplierPriceList.findFirst({
            where: {
                supplierId,
                weekStart: { lte: end },
                weekEnd: { gte: start },
                ...(exceptUid ? { uid: { not: exceptUid } } : {}),
            },
            select: { uid: true, weekStart: true, weekEnd: true },
            orderBy: { weekStart: 'asc' },
        });
    }
    async priceListByUid(uid) {
        const list = await this.prisma.supplierPriceList.findUnique({ where: { uid }, include: LIST_INCLUDE });
        if (!list)
            throw new common_1.NotFoundException('قائمة الأسعار غير موجودة');
        return list;
    }
    async productIdsByUid(uids) {
        const products = await this.prisma.product.findMany({
            where: { uid: { in: uids } },
            select: { id: true, uid: true },
        });
        const map = new Map(products.map((p) => [p.uid, p.id]));
        if (uids.some((u) => !map.has(u)))
            throw new common_1.NotFoundException('صنف غير موجود في القائمة');
        return map;
    }
    async createPriceList(supplierId, weekStart, weekEnd, dto, items) {
        const map = await this.productIdsByUid(items.map((i) => i.productId));
        return this.prisma.supplierPriceList.create({
            data: {
                supplierId,
                weekStart,
                weekEnd,
                note: dto.note ?? null,
                items: { create: items.map((i) => ({ productId: map.get(i.productId), price: i.price })) },
            },
            include: LIST_INCLUDE,
        });
    }
    async updatePriceList(uid, dto, weekStart, weekEnd) {
        const list = await this.priceListByUid(uid);
        const items = (dto.items ?? []).filter((i) => i.price > 0);
        const remove = dto.removeProductIds ?? [];
        const map = await this.productIdsByUid([...items.map((i) => i.productId), ...remove]);
        return this.prisma.$transaction(async (tx) => {
            for (const i of items) {
                const productId = map.get(i.productId);
                await tx.supplierPriceListItem.upsert({
                    where: { priceListId_productId: { priceListId: list.id, productId } },
                    update: { price: i.price },
                    create: { priceListId: list.id, productId, price: i.price },
                });
            }
            if (remove.length) {
                await tx.supplierPriceListItem.deleteMany({
                    where: { priceListId: list.id, productId: { in: remove.map((u) => map.get(u)) } },
                });
            }
            return tx.supplierPriceList.update({
                where: { id: list.id },
                data: {
                    ...(weekStart ? { weekStart } : {}),
                    ...(weekEnd ? { weekEnd } : {}),
                    ...(dto.note !== undefined ? { note: dto.note || null } : {}),
                },
                include: LIST_INCLUDE,
            });
        });
    }
    purchaseLines(supplierIds) {
        return this.prisma.invoiceItem.findMany({
            where: {
                invoice: { partyId: { in: supplierIds }, kind: 'PURCHASE', fake: false, pending: false },
                product: { service: false },
            },
            select: {
                price: true,
                product: { select: { id: true, uid: true, name: true, unit: true, hidden: true } },
                invoice: { select: { id: true, date: true, currency: true, exchangeRate: true } },
            },
            orderBy: { invoice: { date: 'asc' } },
        });
    }
    async saleInvoices(productIds, partnerId, onlySelected = false) {
        const rows = await this.rawSaleInvoices(productIds, partnerId, onlySelected);
        if (!rows.some((r) => r.currency === 'USD' && !r.exchangeRate))
            return rows;
        const rates = await (0, agent_rate_1.agentRates)(this.prisma);
        return rows.map((r) => (r.currency === 'USD' && !r.exchangeRate ? { ...r, exchangeRate: (0, usd_fifo_1.rateAtDate)(rates, r.date) } : r));
    }
    rawSaleInvoices(productIds, partnerId, onlySelected = false) {
        return this.prisma.invoice.findMany({
            where: {
                kind: 'SALE',
                fake: false, pending: false,
                ...(productIds ? { items: { some: { productId: { in: productIds } } } } : {}),
                ...(onlySelected && partnerId ? { partnerVehicles: { some: { partnerId } } } : {}),
            },
            include: {
                party: { select: { uid: true, name: true } },
                partnerVehicles: partnerId ? { where: { partnerId } } : false,
                itemWeeks: { include: { priceList: { select: { uid: true, weekStart: true } } } },
                manifests: {
                    select: { uid: true, no: true, vehicleNo: true, trailerNo: true, vehicleLabel: true },
                    orderBy: { id: 'asc' },
                },
                items: {
                    include: { product: { select: { id: true, uid: true, name: true, unit: true, service: true } } },
                    orderBy: { id: 'asc' },
                },
            },
            orderBy: [{ date: 'desc' }, { id: 'desc' }],
        });
    }
    async sellableInvoiceIdsByUid(uids, productIds) {
        const invoices = await this.prisma.invoice.findMany({
            where: {
                uid: { in: uids },
                kind: 'SALE',
                fake: false, pending: false,
                ...(productIds ? { items: { some: { productId: { in: productIds } } } } : {}),
            },
            select: { id: true, uid: true },
        });
        const map = new Map(invoices.map((i) => [i.uid, i.id]));
        if (uids.some((u) => !map.has(u))) {
            throw new common_1.NotFoundException('فاتورة بيع غير موجودة، أو وهمية، أو لا تحتوي أصناف هذا الاسم');
        }
        return map;
    }
    async invoiceIdByUid(uid) {
        const invoice = await this.prisma.invoice.findUnique({ where: { uid }, select: { id: true } });
        if (!invoice)
            throw new common_1.NotFoundException('الفاتورة غير موجودة');
        return invoice.id;
    }
    async selectInvoices(partnerId, invoiceIds) {
        const { count } = await this.prisma.partnerVehicle.createMany({
            data: invoiceIds.map((invoiceId) => ({ partnerId, invoiceId })),
            skipDuplicates: true,
        });
        return count;
    }
    async unselectInvoice(partnerId, invoiceId) {
        await this.prisma.partnerVehicle.deleteMany({ where: { partnerId, invoiceId } });
        return { ok: true };
    }
    truckCandidates(supplierIds, partnerId) {
        return this.prisma.invoice.findMany({
            where: { kind: 'PURCHASE', fake: false, pending: false, partyId: { in: supplierIds } },
            include: {
                party: { select: { name: true } },
                partnerTrucks: { where: { partnerId }, select: { id: true } },
                manifests: { select: { no: true, vehicleNo: true, vehicleLabel: true }, orderBy: { id: 'asc' } },
                items: {
                    select: { qty: true, price: true, product: { select: { service: true } } },
                },
            },
            orderBy: [{ date: 'desc' }, { id: 'desc' }],
        });
    }
    async truckInvoiceIdsByUid(uids, supplierIds) {
        const invoices = await this.prisma.invoice.findMany({
            where: { uid: { in: uids }, kind: 'PURCHASE', fake: false, pending: false, partyId: { in: supplierIds } },
            select: { id: true, uid: true },
        });
        const map = new Map(invoices.map((i) => [i.uid, i.id]));
        if (uids.some((u) => !map.has(u))) {
            throw new common_1.NotFoundException('فاتورة شراء غير موجودة، أو وهمية، أو ليست من مورد هذا الاسم');
        }
        return map;
    }
    async addTrucks(partnerId, invoiceIds) {
        const { count } = await this.prisma.partnerTruck.createMany({
            data: invoiceIds.map((invoiceId) => ({ partnerId, invoiceId })),
            skipDuplicates: true,
        });
        return count;
    }
    async removeTruck(partnerId, invoiceId) {
        await this.prisma.partnerTruck.deleteMany({ where: { partnerId, invoiceId } });
        return { ok: true };
    }
    trucks(partnerId) {
        return this.prisma.partnerTruck.findMany({
            where: { partnerId },
            include: {
                invoice: {
                    select: {
                        id: true, uid: true, no: true, date: true, currency: true, fake: true,
                        party: { select: { name: true } },
                        manifests: { select: { no: true, vehicleNo: true, vehicleLabel: true }, orderBy: { id: 'asc' } },
                        items: {
                            select: {
                                qty: true, price: true,
                                product: { select: { id: true, uid: true, name: true, unit: true, service: true } },
                            },
                            orderBy: { id: 'asc' },
                        },
                    },
                },
            },
            orderBy: [{ invoice: { date: 'desc' } }, { id: 'desc' }],
        });
    }
    async fixedDues(invoiceIds) {
        if (!invoiceIds.length)
            return new Map();
        const rows = await this.prisma.partnerItem.findMany({
            where: { invoiceId: { in: invoiceIds }, postingId: { not: null }, postedAmount: { not: null } },
            select: { invoiceId: true, productId: true, postedAmount: true },
        });
        const out = new Map();
        for (const r of rows) {
            const k = `${r.invoiceId}:${r.productId}`;
            out.set(k, (out.get(k) ?? 0) + r.postedAmount);
        }
        return out;
    }
    capitalPartnersWithTrucks() {
        return this.prisma.partner.findMany({
            where: { shareBasis: 'CAPITAL', trucks: { some: {} } },
            select: { uid: true },
        });
    }
    async productFlows(productIds) {
        const where = { productId: { in: productIds } };
        const [items, returns, adjustments, loans] = await Promise.all([
            this.prisma.invoiceItem.findMany({
                where: { ...where, invoice: { fake: false, pending: false } },
                select: {
                    id: true, qty: true, price: true, productId: true,
                    invoice: {
                        select: {
                            id: true, uid: true, no: true, kind: true, date: true, currency: true, exchangeRate: true,
                            party: { select: { name: true } },
                        },
                    },
                },
                orderBy: { id: 'asc' },
            }),
            this.prisma.returnItem.findMany({
                where,
                select: { id: true, qty: true, productId: true, return: { select: { kind: true, date: true, invoiceId: true } } },
                orderBy: { id: 'asc' },
            }),
            this.prisma.adjustment.findMany({ where, select: { id: true, qty: true, date: true, productId: true } }),
            this.prisma.loan.findMany({ where, select: { id: true, qty: true, returnedQty: true, date: true, returnDate: true, productId: true, returns: { where: { returnType: 'GOODS' }, select: { id: true, qty: true, date: true } } } }),
        ]);
        if (items.some((i) => i.invoice.kind === 'SALE' && i.invoice.currency === 'USD' && !i.invoice.exchangeRate)) {
            const rates = await (0, agent_rate_1.agentRates)(this.prisma);
            for (const i of items) {
                if (i.invoice.kind === 'SALE' && i.invoice.currency === 'USD' && !i.invoice.exchangeRate) {
                    i.invoice = { ...i.invoice, exchangeRate: (0, usd_fifo_1.rateAtDate)(rates, i.invoice.date) };
                }
            }
        }
        return { items, returns, adjustments, loans };
    }
    purchaseInvoices(productIds, supplierIds, partnerId, onlySelected = false) {
        return this.prisma.invoice.findMany({
            where: {
                kind: 'PURCHASE',
                fake: false, pending: false,
                partyId: { in: supplierIds },
                ...(productIds ? { items: { some: { productId: { in: productIds } } } } : {}),
                ...(onlySelected && partnerId ? { partnerVehicles: { some: { partnerId } } } : {}),
            },
            include: {
                party: { select: { uid: true, name: true } },
                partnerVehicles: partnerId ? { where: { partnerId } } : false,
                items: {
                    include: { product: { select: { id: true, uid: true, name: true, unit: true, service: true } } },
                    orderBy: { id: 'asc' },
                },
            },
            orderBy: [{ date: 'desc' }, { id: 'desc' }],
        });
    }
    async purchasableInvoiceIdsByUid(uids, productIds, supplierIds) {
        const invoices = await this.prisma.invoice.findMany({
            where: {
                uid: { in: uids },
                kind: 'PURCHASE',
                fake: false, pending: false,
                partyId: { in: supplierIds },
                ...(productIds ? { items: { some: { productId: { in: productIds } } } } : {}),
            },
            select: { id: true, uid: true },
        });
        const map = new Map(invoices.map((i) => [i.uid, i.id]));
        if (uids.some((u) => !map.has(u))) {
            throw new common_1.NotFoundException('فاتورة شراء غير موجودة، أو وهمية، أو ليست من مورد هذا الاسم، أو لا تحتوي أصنافه');
        }
        return map;
    }
    async updateVehicle(partnerId, invoiceId, data) {
        const existing = await this.prisma.partnerVehicle.findUnique({
            where: { partnerId_invoiceId: { partnerId, invoiceId } },
        });
        if (!existing)
            throw new common_1.NotFoundException('هذه العربية غير محددة في التصفية');
        return this.prisma.partnerVehicle.update({
            where: { partnerId_invoiceId: { partnerId, invoiceId } },
            data,
        });
    }
    async setItemWeek(invoiceId, productId, priceListId) {
        if (priceListId === null) {
            await this.prisma.invoiceItemWeek.deleteMany({ where: { invoiceId, productId } });
            return { ok: true };
        }
        await this.prisma.invoiceItemWeek.upsert({
            where: { invoiceId_productId: { invoiceId, productId } },
            update: { priceListId },
            create: { invoiceId, productId, priceListId },
        });
        return { ok: true };
    }
    capitalMovements(partnerId) {
        return this.prisma.partnerCapitalMovement.findMany({
            where: { partnerId },
            include: { createdBy: { select: { uid: true, name: true } } },
            orderBy: [{ date: 'asc' }, { id: 'asc' }],
        });
    }
    async capitalMovementByUid(partnerId, uid) {
        const row = await this.prisma.partnerCapitalMovement.findUnique({ where: { uid } });
        if (!row || row.partnerId !== partnerId) {
            throw new common_1.NotFoundException('حركة رأس المال غير موجودة لهذا الاسم');
        }
        return row;
    }
    createCapitalMovement(data) {
        return this.prisma.partnerCapitalMovement.create({ data });
    }
    deleteCapitalMovement(id) {
        return this.prisma.partnerCapitalMovement.delete({ where: { id } });
    }
    payments(partnerId) {
        return this.prisma.partnerPayment.findMany({
            where: { partnerId },
            include: { createdBy: { select: { uid: true, name: true } } },
            orderBy: [{ date: 'asc' }, { id: 'asc' }],
        });
    }
    async paymentByUid(partnerId, uid) {
        const row = await this.prisma.partnerPayment.findUnique({ where: { uid } });
        if (!row || row.partnerId !== partnerId) {
            throw new common_1.NotFoundException('الدفعة غير موجودة لهذا الاسم');
        }
        return row;
    }
    createPayment(data) {
        return this.prisma.partnerPayment.create({ data });
    }
    deletePayment(id) {
        return this.prisma.partnerPayment.delete({ where: { id } });
    }
    deposits(supplierId) {
        return this.prisma.dollarAgentTx.findMany({
            where: { partyId: supplierId, type: exports.DEPOSIT_TX_TYPE },
            include: { agent: { select: { uid: true, name: true } } },
            orderBy: [{ date: 'desc' }, { id: 'desc' }],
        });
    }
    supplierInvoices(supplierId) {
        return this.prisma.invoice.findMany({
            where: { partyId: supplierId, kind: 'PURCHASE', fake: false, pending: false },
            select: {
                uid: true, no: true, date: true, discount: true, currency: true, exchangeRate: true,
                items: { select: { qty: true, price: true } },
            },
            orderBy: [{ date: 'desc' }, { id: 'desc' }],
        });
    }
};
exports.SettlementRepository = SettlementRepository;
exports.SettlementRepository = SettlementRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SettlementRepository);
//# sourceMappingURL=settlement.repository.js.map