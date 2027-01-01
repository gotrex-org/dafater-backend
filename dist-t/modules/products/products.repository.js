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
exports.ProductsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const agent_rate_1 = require("../../common/agent-rate");
const pagination_1 = require("../../common/pagination");
let ProductsRepository = class ProductsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    catalog() {
        return this.prisma.product.findMany({
            where: { hidden: false },
            select: { uid: true, name: true, unit: true, service: true },
            orderBy: { name: 'asc' },
        });
    }
    findAll(q) {
        return (0, pagination_1.paginateSearch)(this.prisma.product, q, {
            where: { hidden: false },
            orderBy: { name: 'asc' },
        }, { name: true }, (r) => [r.name]);
    }
    findOne(id) {
        return this.prisma.product.findUnique({ where: { uid: id } });
    }
    async movements(uid) {
        const product = await this.prisma.product.findUnique({ where: { uid }, select: { id: true } });
        if (!product)
            return [];
        const [items, dealItems, returnItems, adjustments, loans, rates] = await Promise.all([
            this.prisma.invoiceItem.findMany({
                where: { productId: product.id, invoice: { pending: false } },
                include: { invoice: { include: { party: true, warehouse: true } } },
            }),
            this.prisma.dealItem.findMany({
                where: { productId: product.id },
                include: {
                    deal: {
                        include: {
                            supplier: true, client: true,
                            transactions: { where: { type: 'شراء خارجي' }, select: { id: true } },
                        },
                    },
                },
            }),
            this.prisma.returnItem.findMany({
                where: { productId: product.id },
                include: { return: { include: { party: true, warehouse: true } } },
            }),
            this.prisma.adjustment.findMany({ where: { productId: product.id }, include: { warehouse: true } }),
            this.prisma.loan.findMany({
                where: { productId: product.id },
                include: { party: true, warehouse: true, returns: { where: { returnType: 'GOODS' } } },
            }),
            (0, agent_rate_1.agentRates)(this.prisma),
        ]);
        return { items, dealItems, returnItems, adjustments, loans, rates };
    }
    async lastPrices(kind) {
        const items = await this.prisma.invoiceItem.findMany({
            where: { invoice: { kind } },
            select: { price: true, product: { select: { uid: true } }, invoice: { select: { date: true } } },
            orderBy: [{ invoice: { date: 'desc' } }, { id: 'desc' }],
        });
        const byProduct = new Map();
        for (const it of items) {
            if (!byProduct.has(it.product.uid))
                byProduct.set(it.product.uid, { price: it.price, date: it.invoice.date });
        }
        return Array.from(byProduct, ([productId, v]) => ({ productId, price: v.price, date: v.date }));
    }
    create(dto) {
        return this.prisma.product.create({ data: dto });
    }
    update(id, dto) {
        return this.prisma.product.update({ where: { uid: id }, data: dto });
    }
    findByUid(id) {
        return this.prisma.product.findUnique({ where: { uid: id }, select: { id: true, name: true } });
    }
    archive(id) {
        return this.prisma.product.update({ where: { id }, data: { hidden: true } });
    }
    async countHardBlockers(id) {
        const [invoiceItems, dealItems] = await Promise.all([
            this.prisma.invoiceItem.count({ where: { productId: id } }),
            this.prisma.dealItem.count({ where: { productId: id } }),
        ]);
        return invoiceItems + dealItems;
    }
    async countCascadeEligible(id) {
        const [adjustments, loans] = await Promise.all([
            this.prisma.adjustment.count({ where: { productId: id } }),
            this.prisma.loan.count({ where: { productId: id } }),
        ]);
        return adjustments + loans;
    }
    merge(targetId, sourceIds) {
        return this.prisma.$transaction(async (tx) => {
            const target = await tx.product.findUniqueOrThrow({ where: { id: targetId } });
            const sources = await tx.product.findMany({ where: { id: { in: sourceIds } } });
            for (const item of await tx.supplierPriceListItem.findMany({ where: { productId: { in: sourceIds } } })) {
                const existing = await tx.supplierPriceListItem.findUnique({
                    where: { priceListId_productId: { priceListId: item.priceListId, productId: targetId } },
                });
                if (!existing) {
                    await tx.supplierPriceListItem.update({ where: { id: item.id }, data: { productId: targetId } });
                    continue;
                }
                if (!(existing.price > 0) && item.price > 0) {
                    await tx.supplierPriceListItem.update({ where: { id: existing.id }, data: { price: item.price } });
                }
                await tx.supplierPriceListItem.delete({ where: { id: item.id } });
            }
            for (const week of await tx.invoiceItemWeek.findMany({ where: { productId: { in: sourceIds } } })) {
                const existing = await tx.invoiceItemWeek.findUnique({
                    where: { invoiceId_productId: { invoiceId: week.invoiceId, productId: targetId } },
                });
                if (existing)
                    await tx.invoiceItemWeek.delete({ where: { id: week.id } });
                else
                    await tx.invoiceItemWeek.update({ where: { id: week.id }, data: { productId: targetId } });
            }
            const mergedIds = [targetId, ...sourceIds];
            const picked = await tx.partnerItem.findMany({ where: { productId: { in: mergedIds } } });
            for (const item of picked) {
                const lines = item.invoiceId != null
                    ? await tx.invoiceItem.findMany({ where: { invoiceId: item.invoiceId, productId: { in: mergedIds } }, select: { productId: true, qty: true } })
                    : await tx.dealItem.findMany({ where: { dealId: item.dealId, productId: { in: mergedIds } }, select: { productId: true, qty: true } });
                const own = lines.filter((l) => l.productId === item.productId).reduce((s, l) => s + l.qty, 0);
                const mixed = lines.some((l) => l.productId !== item.productId);
                const qty = item.qty == null && mixed
                    ? own - picked.filter((o) => o.id !== item.id && o.partnerId === item.partnerId && o.invoiceId === item.invoiceId
                        && o.dealId === item.dealId && o.productId === item.productId)
                        .reduce((s, o) => s + (o.postedQty ?? o.qty ?? 0), 0)
                    : item.qty;
                if (qty === item.qty && item.productId === targetId)
                    continue;
                await tx.partnerItem.update({ where: { id: item.id }, data: { productId: targetId, qty } });
            }
            const where = { productId: { in: sourceIds } };
            const data = { productId: targetId };
            const items = await tx.invoiceItem.updateMany({ where, data });
            const returns = await tx.returnItem.updateMany({ where, data });
            const deals = await tx.dealItem.updateMany({ where, data });
            const adjustments = await tx.adjustment.updateMany({ where, data });
            const loans = await tx.loan.updateMany({ where, data });
            await tx.transaction.updateMany({ where: { freightProductId: { in: sourceIds } }, data: { freightProductId: targetId } });
            await tx.goodsCostShare.updateMany({ where, data });
            await tx.contractorTripLoad.updateMany({ where, data });
            const firstPositive = (pick) => pick(target) > 0 ? pick(target) : sources.map(pick).find((v) => v > 0) ?? pick(target);
            const lastPrice = async (kind) => (await tx.invoiceItem.findFirst({
                where: { productId: targetId, price: { gt: 0 }, invoice: { kind, fake: false, pending: false, currency: 'EGP' } },
                orderBy: [{ invoice: { date: 'desc' } }, { invoiceId: 'desc' }, { id: 'desc' }],
                select: { price: true },
            }))?.price;
            const [lastBuy, lastSell] = await Promise.all([lastPrice('PURCHASE'), lastPrice('SALE')]);
            const merged = await tx.product.update({
                where: { id: targetId },
                data: {
                    price: firstPositive((p) => p.price),
                    purchasePrice: lastBuy ?? firstPositive((p) => p.purchasePrice),
                    salePrice: lastSell ?? firstPositive((p) => p.salePrice),
                    pinSale: target.pinSale || sources.some((p) => p.pinSale),
                    pinPurchase: target.pinPurchase || sources.some((p) => p.pinPurchase),
                },
            });
            await tx.product.deleteMany({ where: { id: { in: sourceIds } } });
            return {
                product: merged,
                merged: sources.map((p) => p.name),
                moved: {
                    invoiceItems: items.count, returnItems: returns.count, dealItems: deals.count,
                    adjustments: adjustments.count, loans: loans.count,
                },
            };
        }, { timeout: 60000 });
    }
    async removeCascade(id) {
        await this.prisma.adjustment.deleteMany({ where: { productId: id } });
        await this.prisma.loan.deleteMany({ where: { productId: id } });
        return this.prisma.product.delete({ where: { id } });
    }
};
exports.ProductsRepository = ProductsRepository;
exports.ProductsRepository = ProductsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ProductsRepository);
//# sourceMappingURL=products.repository.js.map