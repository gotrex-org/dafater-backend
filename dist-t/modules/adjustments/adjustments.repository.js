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
exports.AdjustmentsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
let AdjustmentsRepository = class AdjustmentsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q, warehouseId) {
        return (0, pagination_1.paginate)(this.prisma.adjustment, q, {
            where: warehouseId ? { warehouse: { uid: warehouseId } } : {},
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: { product: true, warehouse: true },
        });
    }
    create(dto) {
        const { warehouseId, productId, date, ...rest } = dto;
        return this.prisma.adjustment.create({
            data: {
                ...rest,
                date: new Date(date),
                warehouse: { connect: { uid: warehouseId } },
                product: { connect: { uid: productId } },
            },
        });
    }
    async remove(id) {
        const adj = await this.prisma.adjustment.findUnique({ where: { uid: id } });
        if (!adj)
            throw new common_1.NotFoundException('التسوية غير موجودة. ربما تم حذفها من قبل');
        const pair = await this.prisma.adjustment.findFirst({
            where: {
                id: { not: adj.id },
                productId: adj.productId,
                warehouseId: { not: adj.warehouseId },
                date: adj.date,
                createdAt: adj.createdAt,
                qty: -adj.qty,
            },
        });
        await this.prisma.adjustment.deleteMany({ where: { id: { in: pair ? [adj.id, pair.id] : [adj.id] } } });
        return { ok: true, deleted: pair ? 2 : 1 };
    }
    async transfer(dto) {
        if (dto.fromWarehouseId === dto.toWarehouseId)
            throw new common_1.BadRequestException('اختر مخزنين مختلفين');
        return this.prisma.$transaction(async (tx) => {
            const [from, to] = await Promise.all([
                tx.warehouse.findUniqueOrThrow({ where: { uid: dto.fromWarehouseId }, select: { id: true, name: true } }),
                tx.warehouse.findUniqueOrThrow({ where: { uid: dto.toWarehouseId }, select: { id: true, name: true } }),
            ]);
            const products = await tx.product.findMany({
                where: { uid: { in: dto.items.map((i) => i.productId) } },
                select: { id: true, uid: true },
            });
            const idByUid = new Map(products.map((p) => [p.uid, p.id]));
            const date = new Date(dto.date);
            const note = dto.note?.trim();
            const rows = [];
            for (const it of dto.items) {
                const pid = idByUid.get(it.productId);
                if (!pid || !(it.qty > 0))
                    continue;
                rows.push({ date, warehouseId: from.id, productId: pid, qty: -it.qty, note: note || `تحويل إلى ${to.name}` });
                rows.push({ date, warehouseId: to.id, productId: pid, qty: it.qty, note: note || `تحويل من ${from.name}` });
            }
            if (!rows.length)
                throw new common_1.BadRequestException('أضف صنفًا واحدًا على الأقل بكمية صحيحة');
            const createdAt = new Date();
            await tx.adjustment.createMany({ data: rows.map((r) => ({ ...r, createdAt })) });
            return { ok: true, items: rows.length / 2, summary: `تحويل من ${from.name} إلى ${to.name} — ${rows.length / 2} صنف` };
        });
    }
};
exports.AdjustmentsRepository = AdjustmentsRepository;
exports.AdjustmentsRepository = AdjustmentsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AdjustmentsRepository);
//# sourceMappingURL=adjustments.repository.js.map