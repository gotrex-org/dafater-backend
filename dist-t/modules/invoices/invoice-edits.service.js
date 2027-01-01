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
exports.InvoiceEditsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const invoices_service_1 = require("./invoices.service");
const total = (s) => s.items.reduce((t, i) => t + i.qty * i.price, 0) + s.charges.reduce((t, c) => t + c.qty * c.price, 0);
let InvoiceEditsService = class InvoiceEditsService {
    constructor(prisma, invoices) {
        this.prisma = prisma;
        this.invoices = invoices;
    }
    async request(invoiceUid, dto, userId) {
        const inv = await this.prisma.invoice.findUnique({ where: { uid: invoiceUid }, select: { id: true } });
        if (!inv)
            throw new common_1.NotFoundException('Invoice not found');
        const payload = JSON.parse(JSON.stringify(dto));
        await this.prisma.invoiceEditRequest.upsert({
            where: { invoiceId: inv.id },
            create: { invoiceId: inv.id, payload, requestedById: userId ?? null },
            update: { payload, requestedById: userId ?? null, createdAt: new Date() },
        });
        return { pending: true };
    }
    async list() {
        const rows = await this.prisma.invoiceEditRequest.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                requestedBy: { select: { name: true } },
                invoice: { select: { uid: true, no: true, kind: true, date: true, party: { select: { name: true } } } },
            },
        });
        return rows.map((r) => ({
            id: r.uid,
            createdAt: r.createdAt,
            requestedBy: r.requestedBy?.name ?? null,
            invoiceId: r.invoice.uid,
            invoiceNo: r.invoice.no,
            kind: r.invoice.kind,
            partyName: r.invoice.party.name,
        }));
    }
    async detail(uid) {
        const r = await this.find(uid);
        const inv = await this.prisma.invoice.findUniqueOrThrow({
            where: { id: r.invoiceId },
            include: {
                party: { select: { name: true } }, warehouse: { select: { name: true } },
                items: { orderBy: { id: 'asc' }, include: { product: { select: { name: true } } } },
                charges: { orderBy: { id: 'asc' }, include: { chargeType: { select: { name: true } } } },
            },
        });
        const before = {
            date: inv.date.toISOString(),
            partyName: inv.party.name,
            warehouseName: inv.warehouse.name,
            items: inv.items.map((i) => ({ name: i.product.name, qty: i.qty, price: i.price })),
            charges: inv.charges.map((c) => ({ name: c.chargeType.name, qty: c.qty, price: c.price })),
            paid: inv.paid, discount: inv.discount, fake: inv.fake, note: inv.note,
        };
        const after = await this.snapshot(r.payload);
        return {
            id: r.uid,
            createdAt: r.createdAt,
            requestedBy: r.requestedBy?.name ?? null,
            invoiceId: inv.uid,
            invoiceNo: inv.no,
            kind: inv.kind,
            before: { ...before, total: total(before) },
            after: { ...after, total: total(after) },
        };
    }
    async approve(uid) {
        const r = await this.find(uid);
        const inv = await this.prisma.invoice.findUniqueOrThrow({ where: { id: r.invoiceId }, select: { uid: true } });
        const res = await this.invoices.update(inv.uid, r.payload, r.requestedById ?? undefined);
        await this.prisma.invoiceEditRequest.deleteMany({ where: { id: r.id } });
        return res;
    }
    async reject(uid) {
        const r = await this.find(uid);
        await this.prisma.invoiceEditRequest.delete({ where: { id: r.id } });
        return { ok: true };
    }
    async find(uid) {
        const r = await this.prisma.invoiceEditRequest.findUnique({
            where: { uid }, include: { requestedBy: { select: { name: true } } },
        });
        if (!r)
            throw new common_1.NotFoundException('هذا التعديل غير موجود، ربما تمت الموافقة عليه أو رفضه');
        return r;
    }
    async snapshot(dto) {
        const productUids = [...new Set(dto.items.map((i) => i.productId))];
        const chargeUids = [...new Set((dto.charges ?? []).map((c) => c.chargeTypeId))];
        const [party, warehouse, products, chargeTypes] = await Promise.all([
            this.prisma.party.findUnique({ where: { uid: dto.partyId }, select: { name: true } }),
            this.prisma.warehouse.findUnique({ where: { uid: dto.warehouseId }, select: { name: true } }),
            this.prisma.product.findMany({ where: { uid: { in: productUids } }, select: { uid: true, name: true } }),
            this.prisma.chargeType.findMany({ where: { uid: { in: chargeUids } }, select: { uid: true, name: true } }),
        ]);
        const pName = new Map(products.map((p) => [p.uid, p.name]));
        const cName = new Map(chargeTypes.map((c) => [c.uid, c.name]));
        return {
            date: new Date(dto.date).toISOString(),
            partyName: party?.name ?? '—',
            warehouseName: warehouse?.name ?? '—',
            items: dto.items.map((i) => ({ name: pName.get(i.productId) ?? '—', qty: i.qty, price: i.price })),
            charges: (dto.charges ?? []).map((c) => ({ name: cName.get(c.chargeTypeId) ?? '—', qty: c.qty ?? 1, price: c.price })),
            paid: dto.paid ?? 0, discount: dto.discount ?? 0, fake: !!dto.fake, note: dto.note ?? null,
        };
    }
};
exports.InvoiceEditsService = InvoiceEditsService;
exports.InvoiceEditsService = InvoiceEditsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, invoices_service_1.InvoicesService])
], InvoiceEditsService);
//# sourceMappingURL=invoice-edits.service.js.map