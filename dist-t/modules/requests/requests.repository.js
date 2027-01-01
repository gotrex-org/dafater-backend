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
exports.RequestsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
let RequestsRepository = class RequestsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q, done, clientId) {
        const where = {};
        if (done !== undefined)
            where.done = done;
        if (clientId)
            where.client = { uid: clientId };
        return (0, pagination_1.paginate)(this.prisma.request, q, {
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: { client: true, items: true },
        });
    }
    create(dto) {
        return this.prisma.request.create({
            data: {
                date: new Date(dto.date), note: dto.note,
                client: { connect: { uid: dto.clientId } },
                items: { create: dto.items },
            },
            include: { items: true, client: true },
        });
    }
    markDone(id) {
        return this.prisma.$transaction(async (tx) => {
            const req = await tx.request.findUniqueOrThrow({ where: { uid: id }, include: { items: true } });
            for (const it of req.items) {
                if ((it.received ?? 0) < it.qty)
                    await tx.requestItem.update({ where: { id: it.id }, data: { received: it.qty } });
            }
            return tx.request.update({ where: { id: req.id }, data: { done: true, doneDate: new Date() } });
        });
    }
    receive(id, dto) {
        return this.prisma.$transaction(async (tx) => {
            const req = await tx.request.findUniqueOrThrow({ where: { uid: id }, select: { id: true } });
            for (const it of dto.items) {
                await tx.requestItem.update({ where: { uid: it.id }, data: { received: Math.max(0, it.received) } });
            }
            const items = await tx.requestItem.findMany({ where: { requestId: req.id } });
            const allReceived = items.length > 0 && items.every((i) => (i.received ?? 0) >= i.qty);
            if (allReceived)
                await tx.request.update({ where: { id: req.id }, data: { done: true, doneDate: new Date() } });
            return tx.request.findUnique({ where: { id: req.id }, include: { items: true, client: true } });
        });
    }
    remove(id) {
        return this.prisma.request.delete({ where: { uid: id } });
    }
};
exports.RequestsRepository = RequestsRepository;
exports.RequestsRepository = RequestsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], RequestsRepository);
//# sourceMappingURL=requests.repository.js.map