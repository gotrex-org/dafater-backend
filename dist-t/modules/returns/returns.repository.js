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
exports.ReturnsRepository = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const currency_guard_1 = require("../../common/currency-guard");
const RETURN_INCLUDE = {
    party: true,
    warehouse: true,
    treasury: true,
    invoice: { select: { uid: true, no: true, kind: true } },
    items: { include: { product: true } },
};
let ReturnsRepository = class ReturnsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q, kind) {
        const where = {};
        if (kind)
            where.kind = kind;
        if (q.from || q.to)
            where.date = {
                gte: q.from ? new Date(q.from) : undefined,
                lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
            };
        return (0, pagination_1.paginateSearch)(this.prisma.return, q, {
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: RETURN_INCLUDE,
        }, { no: true, party: { select: { name: true } } }, (r) => [r.no, r.party?.name]);
    }
    findOne(id) {
        return this.prisma.return.findUnique({ where: { uid: id }, include: RETURN_INCLUDE });
    }
    findByUid(id) {
        return this.prisma.return.findUnique({ where: { uid: id }, select: { id: true } });
    }
    remove(id) {
        return this.prisma.return.delete({ where: { uid: id } });
    }
    async resolve(tx, dto, excludeReturnId) {
        const refund = dto.refund && dto.refund > 0 ? dto.refund : 0;
        if (!dto.items.length)
            throw new common_1.BadRequestException('أضف صنفاً واحداً على الأقل');
        const [party, warehouse, treasury] = await Promise.all([
            tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true, currency: true } }),
            tx.warehouse.findUniqueOrThrow({ where: { uid: dto.warehouseId }, select: { id: true } }),
            dto.treasuryId
                ? tx.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { id: true, currency: true } })
                : Promise.resolve(null),
        ]);
        (0, currency_guard_1.assertCashTreasury)(refund, treasury, 'حددت مبلغ استرداد. اختر الخزنة');
        if (refund > 0 && treasury)
            (0, currency_guard_1.assertCashCurrency)(party.currency, treasury.currency);
        const products = await tx.product.findMany({
            where: { uid: { in: dto.items.map((it) => it.productId) } },
            select: { id: true, uid: true, name: true },
        });
        const productIdByUid = new Map(products.map((p) => [p.uid, p.id]));
        const nameById = new Map(products.map((p) => [p.id, p.name]));
        if (dto.items.some((it) => !productIdByUid.has(it.productId)))
            throw new common_1.BadRequestException('صنف غير موجود في المرتجع');
        let invoiceId = null;
        if (dto.invoiceId) {
            const invoice = await tx.invoice.findUniqueOrThrow({
                where: { uid: dto.invoiceId },
                include: { items: true },
            });
            if (invoice.pending)
                throw new common_1.BadRequestException('لا يمكن عمل مرتجع من فاتورة معلقة. رحّل الفاتورة أولاً');
            if (invoice.partyId !== party.id)
                throw new common_1.BadRequestException(`الفاتورة رقم ${invoice.no} ليست لنفس الطرف`);
            invoiceId = invoice.id;
            const soldByProduct = new Map();
            for (const it of invoice.items)
                soldByProduct.set(it.productId, (soldByProduct.get(it.productId) || 0) + it.qty);
            const prevReturns = await tx.returnItem.findMany({
                where: { return: { invoiceId: invoice.id, ...(excludeReturnId ? { id: { not: excludeReturnId } } : {}) } },
                select: { productId: true, qty: true },
            });
            const returnedByProduct = new Map();
            for (const r of prevReturns)
                returnedByProduct.set(r.productId, (returnedByProduct.get(r.productId) || 0) + r.qty);
            const wanted = new Map();
            for (const it of dto.items) {
                const pid = productIdByUid.get(it.productId);
                wanted.set(pid, (wanted.get(pid) || 0) + it.qty);
            }
            for (const [pid, qty] of wanted) {
                const left = (soldByProduct.get(pid) || 0) - (returnedByProduct.get(pid) || 0);
                if (qty > left + 0.0001) {
                    throw new common_1.BadRequestException(`الكمية المرتجعة من ${nameById.get(pid) ?? 'الصنف'} أكبر من المتبقي في الفاتورة (المتبقي ${Math.max(0, left)})`);
                }
            }
        }
        return { party, warehouse, treasury, productIdByUid, invoiceId, refund };
    }
    async create(dto, createdById) {
        const date = new Date(dto.date);
        const isSale = dto.kind === client_1.InvoiceKind.SALE;
        const total = dto.items.reduce((s, it) => s + it.qty * it.price, 0);
        return this.prisma.$transaction(async (tx) => {
            const { party, warehouse, treasury, productIdByUid, invoiceId, refund } = await this.resolve(tx, dto);
            const no = dto.no?.trim() || (await this.nextNo(tx, party.id));
            const ret = await tx.return.create({
                data: {
                    kind: dto.kind,
                    no,
                    date,
                    partyId: party.id,
                    warehouseId: warehouse.id,
                    invoiceId,
                    refund,
                    treasuryId: treasury?.id ?? null,
                    note: dto.note ?? null,
                    items: {
                        create: dto.items.map((it) => ({
                            productId: productIdByUid.get(it.productId),
                            qty: it.qty,
                            price: it.price,
                        })),
                    },
                },
            });
            const txns = this.buildTxns(ret.id, { partyId: party.id, treasuryId: treasury?.id ?? null, date, no, total, refund, isSale, createdById });
            if (txns.length)
                await tx.transaction.createMany({ data: txns });
            return tx.return.findUnique({ where: { id: ret.id }, include: RETURN_INCLUDE });
        });
    }
    async update(uid, dto) {
        return this.prisma.$transaction(async (tx) => {
            const cur = await tx.return.findUniqueOrThrow({
                where: { uid },
                select: { id: true, kind: true, no: true, transactions: { select: { createdById: true }, take: 1, orderBy: { id: 'asc' } } },
            });
            const full = { ...dto, kind: cur.kind };
            const { party, warehouse, treasury, productIdByUid, invoiceId, refund } = await this.resolve(tx, full, cur.id);
            const date = new Date(dto.date);
            const no = dto.no?.trim() || cur.no;
            const total = dto.items.reduce((s, it) => s + it.qty * it.price, 0);
            await tx.returnItem.deleteMany({ where: { returnId: cur.id } });
            await tx.transaction.deleteMany({ where: { returnId: cur.id } });
            await tx.return.update({
                where: { id: cur.id },
                data: {
                    no,
                    date,
                    partyId: party.id,
                    warehouseId: warehouse.id,
                    invoiceId,
                    refund,
                    treasuryId: refund > 0 ? treasury?.id ?? null : null,
                    note: dto.note?.trim() || null,
                    items: {
                        create: dto.items.map((it) => ({
                            productId: productIdByUid.get(it.productId),
                            qty: it.qty,
                            price: it.price,
                        })),
                    },
                },
            });
            const createdById = cur.transactions[0]?.createdById ?? undefined;
            const txns = this.buildTxns(cur.id, {
                partyId: party.id, treasuryId: treasury?.id ?? null, date, no, total, refund,
                isSale: cur.kind === client_1.InvoiceKind.SALE, createdById,
            });
            if (txns.length)
                await tx.transaction.createMany({ data: txns });
            return tx.return.findUnique({ where: { id: cur.id }, include: RETURN_INCLUDE });
        });
    }
    async nextNo(tx, partyId) {
        const rows = await tx.return.findMany({ where: { partyId }, select: { no: true } });
        const max = rows.reduce((mx, r) => {
            const n = parseInt(r.no, 10);
            return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        return String(max + 1);
    }
    async peekNextNo(partyUid) {
        const party = await this.prisma.party.findUnique({ where: { uid: partyUid }, select: { id: true } });
        if (!party)
            return { no: '1' };
        const rows = await this.prisma.return.findMany({ where: { partyId: party.id }, select: { no: true } });
        const max = rows.reduce((mx, r) => {
            const n = parseInt(r.no, 10);
            return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        return { no: String(max + 1) };
    }
    buildTxns(returnId, p) {
        const { partyId, treasuryId, date, no, total, refund, isSale, createdById } = p;
        const txns = [];
        if (isSale) {
            txns.push({ date, type: 'مرتجع بيع', partyId, credit: total, note: `مرتجع بيع #${no}`, returnId });
            if (refund > 0)
                txns.push({ date, type: 'استرداد نقدي', partyId, treasuryId, debit: refund, cashOut: refund, note: `استرداد نقدي — مرتجع #${no}`, returnId });
        }
        else {
            txns.push({ date, type: 'مرتجع شراء', partyId, debit: total, note: `مرتجع شراء #${no}`, returnId });
            if (refund > 0)
                txns.push({ date, type: 'مبلغ مسترد', partyId, treasuryId, credit: refund, cashIn: refund, note: `مبلغ مسترد — مرتجع #${no}`, returnId });
        }
        return createdById ? txns.map((t) => ({ ...t, createdById })) : txns;
    }
};
exports.ReturnsRepository = ReturnsRepository;
exports.ReturnsRepository = ReturnsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ReturnsRepository);
//# sourceMappingURL=returns.repository.js.map