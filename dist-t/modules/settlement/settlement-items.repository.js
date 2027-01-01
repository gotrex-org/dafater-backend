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
exports.SettlementItemsRepository = exports.splitRow = void 0;
exports.normalizeAr = normalizeAr;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const item_split_1 = require("./item-split");
function normalizeAr(s) {
    return (s || '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[ً-ْـ]/g, '')
        .trim()
        .toLowerCase();
}
const splitRow = (r) => ({
    id: r.id, qty: r.qty, posted: r.postingId != null && r.postedAmount != null ? r.postedQty : null,
});
exports.splitRow = splitRow;
const PURCHASE = { kind: 'PURCHASE', fake: false, pending: false };
const DEAL_BUY_TX = 'شراء خارجي';
const BUYER = {
    where: { createdById: { not: null } },
    select: { createdBy: { select: { name: true } } },
    orderBy: { id: 'asc' },
    take: 1,
};
const dateRange = (from, to) => (from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {});
let SettlementItemsRepository = class SettlementItemsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    selected(partnerId) {
        return this.prisma.partnerItem.findMany({
            where: { partnerId },
            include: {
                product: { select: { uid: true, name: true, unit: true } },
                posting: { select: { uid: true, no: true, date: true } },
                invoice: {
                    select: {
                        id: true, uid: true, no: true, date: true, currency: true,
                        party: { select: { name: true } },
                        items: { select: { productId: true, qty: true, price: true } },
                        transactions: BUYER,
                    },
                },
                deal: {
                    select: {
                        id: true, uid: true, no: true, date: true,
                        supplier: { select: { name: true, currency: true } },
                        items: { select: { productId: true, qty: true, buyPrice: true } },
                        transactions: { where: { type: DEAL_BUY_TX }, select: { id: true, createdBy: { select: { name: true } } } },
                    },
                },
            },
            orderBy: { id: 'asc' },
        });
    }
    async purchaseLines(from, to) {
        const [inv, deal] = await Promise.all([
            this.prisma.invoiceItem.findMany({
                where: { product: { service: false }, invoice: { ...PURCHASE, ...dateRange(from, to) } },
                select: {
                    qty: true, productId: true,
                    product: { select: { uid: true, name: true, unit: true } },
                    invoice: { select: { id: true, uid: true, no: true, date: true, party: { select: { name: true } }, transactions: BUYER } },
                },
            }),
            this.prisma.dealItem.findMany({
                where: { product: { service: false }, deal: dateRange(from, to) },
                select: {
                    qty: true, productId: true,
                    product: { select: { uid: true, name: true, unit: true } },
                    deal: { select: { id: true, uid: true, no: true, date: true, supplier: { select: { name: true } }, transactions: BUYER } },
                },
            }),
        ]);
        const lines = [
            ...inv.map((l) => ({
                kind: 'invoice', docId: l.invoice.id, docUid: l.invoice.uid, no: l.invoice.no,
                date: l.invoice.date, supplierName: l.invoice.party?.name ?? '',
                buyer: l.invoice.transactions[0]?.createdBy?.name ?? null,
                productId: l.productId, product: l.product, qty: l.qty,
            })),
            ...deal.map((l) => ({
                kind: 'deal', docId: l.deal.id, docUid: l.deal.uid, no: l.deal.no,
                date: l.deal.date, supplierName: l.deal.supplier?.name ?? '',
                buyer: l.deal.transactions[0]?.createdBy?.name ?? null,
                productId: l.productId, product: l.product, qty: l.qty,
            })),
        ];
        return lines.sort((a, b) => b.date.getTime() - a.date.getTime() || b.docId - a.docId);
    }
    marks(partnerId, invoiceIds, dealIds) {
        return this.prisma.partnerItem.findMany({
            where: { partnerId, OR: [{ invoiceId: { in: invoiceIds } }, { dealId: { in: dealIds } }] },
            select: {
                id: true, uid: true, invoiceId: true, dealId: true, productId: true, approved: true, qty: true,
                postingId: true, postedQty: true, postedAmount: true,
            },
            orderBy: { id: 'asc' },
        });
    }
    async resolve(refs) {
        const invRefs = refs.filter((r) => r.kind !== 'deal');
        const dealRefs = refs.filter((r) => r.kind === 'deal');
        const [invLines, dealLines] = await Promise.all([
            this.prisma.invoiceItem.findMany({
                where: {
                    product: { uid: { in: invRefs.map((p) => p.productId) }, service: false },
                    invoice: { ...PURCHASE, uid: { in: invRefs.map((p) => p.invoiceId) } },
                },
                select: { invoiceId: true, productId: true, qty: true, invoice: { select: { uid: true } }, product: { select: { uid: true } } },
            }),
            this.prisma.dealItem.findMany({
                where: {
                    product: { uid: { in: dealRefs.map((p) => p.productId) }, service: false },
                    deal: { uid: { in: dealRefs.map((p) => p.invoiceId) } },
                },
                select: { dealId: true, productId: true, qty: true, deal: { select: { uid: true } }, product: { select: { uid: true } } },
            }),
        ]);
        const sum = (rows) => {
            const m = new Map();
            for (const [k, l] of rows) {
                const cur = m.get(k);
                if (cur)
                    cur.qty += l.qty;
                else
                    m.set(k, { line: l, qty: l.qty });
            }
            return m;
        };
        const inv = sum(invLines.map((l) => [`${l.invoice.uid}:${l.product.uid}`, l]));
        const deal = sum(dealLines.map((l) => [`${l.deal.uid}:${l.product.uid}`, l]));
        return refs.map((r) => {
            if (r.kind === 'deal') {
                const g = deal.get(`${r.invoiceId}:${r.productId}`);
                if (!g)
                    throw new common_1.NotFoundException('الصنف غير موجود في عملية البيع الخارجي');
                return { invoiceId: null, dealId: g.line.dealId, productId: g.line.productId, docQty: g.qty, qty: r.qty ?? null };
            }
            const g = inv.get(`${r.invoiceId}:${r.productId}`);
            if (!g)
                throw new common_1.NotFoundException('الصنف غير موجود في فاتورة الشراء، أو الفاتورة وهمية');
            return { invoiceId: g.line.invoiceId, dealId: null, productId: g.line.productId, docQty: g.qty, qty: r.qty ?? null };
        });
    }
    async add(partnerId, keys, approved) {
        return this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT "id" FROM "Partner" WHERE "id" = ${partnerId} FOR UPDATE`;
            let added = 0;
            for (const k of keys) {
                const where = { partnerId, invoiceId: k.invoiceId, dealId: k.dealId, productId: k.productId };
                const rows = await tx.partnerItem.findMany({
                    where, select: { id: true, qty: true, postingId: true, postedQty: true, postedAmount: true },
                });
                const { left } = (0, item_split_1.splitQty)(k.docQty, rows.map(exports.splitRow));
                if (!left) {
                    if (k.qty != null)
                        throw new common_1.BadRequestException('لا يوجد باقٍ من هذا الصنف في المستند. حدّث الصفحة');
                    continue;
                }
                if (k.qty != null && !(k.qty > 0))
                    throw new common_1.BadRequestException('الكمية يجب أن تكون أكبر من صفر');
                if (k.qty != null && k.qty > left + item_split_1.QTY_EPS) {
                    throw new common_1.BadRequestException(`الكمية أكبر من المتبقي من الصنف (${Math.round(left * 100) / 100})`);
                }
                const all = k.qty == null || Math.abs(k.qty - left) <= item_split_1.QTY_EPS;
                await tx.partnerItem.create({ data: { ...where, qty: all ? (rows.length ? left : null) : k.qty, approved } });
                added++;
            }
            return added;
        });
    }
    async byUid(partnerId, uid) {
        const row = await this.prisma.partnerItem.findUnique({ where: { uid } });
        if (!row || row.partnerId !== partnerId)
            throw new common_1.NotFoundException('هذا الصنف غير محدد في التصفية');
        return row;
    }
    updatePosted(id, data) {
        return this.prisma.partnerItem.update({ where: { id }, data });
    }
    setQty(id, qty) {
        return this.prisma.partnerItem.update({ where: { id }, data: { qty } });
    }
    update(id, data) {
        return this.prisma.partnerItem.update({ where: { id }, data });
    }
    remove(id) {
        return this.prisma.partnerItem.delete({ where: { id } });
    }
    postings(partnerId) {
        return this.prisma.partnerPosting.findMany({
            where: { partnerId },
            include: { createdBy: { select: { name: true } } },
            orderBy: [{ date: 'asc' }, { no: 'asc' }],
        });
    }
    async postingByUid(partnerId, uid) {
        const p = await this.prisma.partnerPosting.findUnique({ where: { uid } });
        if (!p || p.partnerId !== partnerId)
            throw new common_1.NotFoundException('الترحيل غير موجود لهذا الاسم');
        return p;
    }
    async createPosting(partnerId, data, items, manifests = []) {
        return this.prisma.$transaction(async (tx) => {
            const last = await tx.partnerPosting.findFirst({ where: { partnerId }, orderBy: { no: 'desc' }, select: { no: true } });
            const posting = await tx.partnerPosting.create({ data: { partnerId, no: (last?.no ?? 0) + 1, ...data } });
            for (const it of items) {
                const { count } = await tx.partnerItem.updateMany({
                    where: { id: it.id, partnerId, postingId: null },
                    data: { postingId: posting.id, postedQty: it.qty, postedPrice: it.price, postedAmount: it.amount },
                });
                if (!count)
                    throw new common_1.BadRequestException('صنف في القائمة اترحّل قبل كده — حدّث الصفحة');
            }
            for (const m of manifests) {
                const { count } = await tx.partnerManifest.updateMany({
                    where: { id: m.id, partnerId, postingId: null },
                    data: { postingId: posting.id, postedAmount: m.amount },
                });
                if (!count)
                    throw new common_1.BadRequestException('عربية في القائمة اترحّلت قبل كده — حدّث الصفحة');
            }
            return posting;
        });
    }
    async deletePosting(id) {
        await this.prisma.$transaction([
            this.prisma.partnerItem.updateMany({
                where: { postingId: id },
                data: { postingId: null, postedQty: null, postedPrice: null, postedAmount: null },
            }),
            this.prisma.partnerManifest.updateMany({
                where: { postingId: id },
                data: { postingId: null, postedAmount: null },
            }),
            this.prisma.partnerPosting.delete({ where: { id } }),
        ]);
    }
};
exports.SettlementItemsRepository = SettlementItemsRepository;
exports.SettlementItemsRepository = SettlementItemsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SettlementItemsRepository);
//# sourceMappingURL=settlement-items.repository.js.map