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
exports.FinanceService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
let FinanceService = class FinanceService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    range(from, to) {
        if (!from && !to)
            return undefined;
        return {
            gte: from ? new Date(from) : undefined,
            lt: to ? new Date(new Date(to).getTime() + 86400000) : undefined,
        };
    }
    async findAll(ownerId, from, to) {
        const date = this.range(from, to);
        const rows = await this.prisma.ownerEntry.findMany({
            where: { ownerId, ...(date ? { date } : {}) },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        });
        const totals = {};
        for (const k of Object.values(client_1.OwnerEntryKind))
            totals[k] = { amount: 0, discount: 0, net: 0, count: 0 };
        for (const r of rows) {
            const t = totals[r.kind];
            t.amount += r.amount;
            t.discount += r.discount;
            t.net += r.amount - r.discount;
            t.count += 1;
        }
        return { entries: rows, totals };
    }
    create(ownerId, dto) {
        return this.prisma.ownerEntry.create({
            data: {
                ownerId,
                kind: dto.kind,
                title: dto.title,
                amount: dto.amount,
                discount: dto.discount ?? 0,
                date: new Date(dto.date),
                note: dto.note ?? null,
            },
        });
    }
    async own(uid, ownerId) {
        const r = await this.prisma.ownerEntry.findUnique({ where: { uid } });
        if (!r)
            throw new common_1.NotFoundException('Entry not found');
        if (r.ownerId !== ownerId)
            throw new common_1.ForbiddenException('غير مصرح لك');
        return r;
    }
    async update(uid, ownerId, dto) {
        await this.own(uid, ownerId);
        return this.prisma.ownerEntry.update({
            where: { uid },
            data: {
                ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
                ...(dto.title !== undefined ? { title: dto.title } : {}),
                ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
                ...(dto.discount !== undefined ? { discount: dto.discount } : {}),
                ...(dto.date !== undefined ? { date: new Date(dto.date) } : {}),
                ...(dto.note !== undefined ? { note: dto.note } : {}),
            },
        });
    }
    async remove(uid, ownerId) {
        await this.own(uid, ownerId);
        return this.prisma.ownerEntry.delete({ where: { uid } });
    }
};
exports.FinanceService = FinanceService;
exports.FinanceService = FinanceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], FinanceService);
//# sourceMappingURL=finance.service.js.map