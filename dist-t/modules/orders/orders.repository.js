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
exports.OrdersRepository = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
let OrdersRepository = class OrdersRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q, done) {
        const where = {};
        if (done !== undefined)
            where.status = done ? client_1.OrderStatus.DONE : client_1.OrderStatus.NEW;
        if (q.from || q.to)
            where.date = {
                gte: q.from ? new Date(q.from) : undefined,
                lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
            };
        return (0, pagination_1.paginateSearch)(this.prisma.order, q, {
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: { items: true, party: { select: { uid: true, name: true } } },
        }, { name: true, party: { select: { name: true } } }, (r) => [r.name, r.party?.name]);
    }
    create(dto) {
        return this.prisma.order.create({
            data: { name: dto.name, phone: dto.phone, note: dto.note, items: { create: dto.items } },
            include: { items: true },
        });
    }
    setStatus(id, status) {
        return this.prisma.$transaction(async (tx) => {
            const order = await tx.order.findUniqueOrThrow({ where: { uid: id }, include: { items: true } });
            if (status === client_1.OrderStatus.DONE) {
                for (const it of order.items) {
                    if ((it.received ?? 0) < it.qty)
                        await tx.orderItem.update({ where: { id: it.id }, data: { received: it.qty } });
                }
            }
            return tx.order.update({ where: { id: order.id }, data: { status }, include: { items: true, party: { select: { uid: true, name: true } } } });
        });
    }
    receive(id, dto) {
        return this.prisma.$transaction(async (tx) => {
            const order = await tx.order.findUniqueOrThrow({ where: { uid: id }, select: { id: true } });
            for (const it of dto.items) {
                await tx.orderItem.update({ where: { uid: it.id }, data: { received: Math.max(0, it.received) } });
            }
            const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
            const allReceived = items.length > 0 && items.every((i) => (i.received ?? 0) >= i.qty);
            if (allReceived)
                await tx.order.update({ where: { id: order.id }, data: { status: client_1.OrderStatus.DONE } });
            return tx.order.findUnique({ where: { id: order.id }, include: { items: true, party: { select: { uid: true, name: true } } } });
        });
    }
    update(id, dto) {
        const { items, ...rest } = dto;
        return this.prisma.order.update({
            where: { uid: id },
            data: {
                ...rest,
                ...(items !== undefined ? { items: { deleteMany: {}, createMany: { data: items } } } : {}),
            },
            include: { items: true },
        });
    }
    remove(id) {
        return this.prisma.order.delete({ where: { uid: id } });
    }
    findByParty(partyIntId, q) {
        return (0, pagination_1.paginate)(this.prisma.order, q, {
            where: { partyId: partyIntId },
            include: { items: true },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        });
    }
    createForCustomer(customer, dto) {
        return this.prisma.order.create({
            data: { name: customer.name, note: dto.note, partyId: customer.partyIntId, items: { create: dto.items } },
            include: { items: true },
        });
    }
};
exports.OrdersRepository = OrdersRepository;
exports.OrdersRepository = OrdersRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], OrdersRepository);
//# sourceMappingURL=orders.repository.js.map