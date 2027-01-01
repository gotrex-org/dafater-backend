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
exports.ChargeTypesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let ChargeTypesService = class ChargeTypesService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(includeHidden = false) {
        return this.prisma.chargeType.findMany({
            where: includeHidden ? {} : { hidden: false },
            orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
            include: { _count: { select: { charges: true } } },
        });
    }
    async create(dto) {
        const name = dto.name.trim();
        const existing = await this.prisma.chargeType.findUnique({ where: { name } });
        if (existing) {
            if (existing.hidden)
                return this.prisma.chargeType.update({ where: { id: existing.id }, data: { hidden: false } });
            throw new common_1.ConflictException('يوجد بند بنفس الاسم');
        }
        const max = await this.prisma.chargeType.aggregate({ _max: { sortOrder: true } });
        return this.prisma.chargeType.create({
            data: { name, sortOrder: dto.sortOrder ?? (max._max.sortOrder ?? 0) + 1 },
        });
    }
    async update(uid, dto) {
        const ct = await this.prisma.chargeType.findUnique({ where: { uid } });
        if (!ct)
            throw new common_1.NotFoundException('البند غير موجود');
        if (dto.name !== undefined) {
            const dup = await this.prisma.chargeType.findFirst({ where: { name: dto.name.trim(), NOT: { id: ct.id } } });
            if (dup)
                throw new common_1.ConflictException('يوجد بند بنفس الاسم');
        }
        return this.prisma.chargeType.update({
            where: { id: ct.id },
            data: {
                ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
                ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
                ...(dto.hidden !== undefined ? { hidden: dto.hidden } : {}),
            },
        });
    }
    async remove(uid) {
        const ct = await this.prisma.chargeType.findUnique({ where: { uid }, include: { _count: { select: { charges: true, dealCharges: true } } } });
        if (!ct)
            throw new common_1.NotFoundException('البند غير موجود');
        if (ct._count.charges + ct._count.dealCharges > 0) {
            await this.prisma.chargeType.update({ where: { id: ct.id }, data: { hidden: true } });
            return { ok: true, archived: true };
        }
        await this.prisma.chargeType.delete({ where: { id: ct.id } });
        return { ok: true, archived: false };
    }
};
exports.ChargeTypesService = ChargeTypesService;
exports.ChargeTypesService = ChargeTypesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ChargeTypesService);
//# sourceMappingURL=charge-types.service.js.map