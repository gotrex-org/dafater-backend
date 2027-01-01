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
exports.DriversRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const transaction_cascade_1 = require("../../common/transaction-cascade");
let DriversRepository = class DriversRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(q) {
        const result = await (0, pagination_1.paginateSearch)(this.prisma.driver, q, { where: {}, orderBy: { name: 'asc' } }, { name: true }, (r) => [r.name]);
        const [advByName, delayByName] = await Promise.all([
            this.prisma.driverAdvance.groupBy({ by: ['driverName'], _sum: { amount: true } }),
            this.prisma.driverTrip.groupBy({ by: ['driverName'], _sum: { delayFee: true } }),
        ]);
        const adv = new Map(advByName.map((a) => [a.driverName, a._sum.amount || 0]));
        const dly = new Map(delayByName.map((d) => [d.driverName, d._sum.delayFee || 0]));
        result.data = result.data.map((d) => {
            const totalAdvance = adv.get(d.name) || 0;
            const delayEarned = dly.get(d.name) || 0;
            return { ...d, totalAdvance, delayEarned, outstandingAdvance: Math.max(0, totalAdvance - delayEarned) };
        });
        return result;
    }
    async createAdvance(dto, createdById) {
        const treasury = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true } });
        if (!treasury)
            throw new common_1.BadRequestException('اختر الخزنة');
        return this.prisma.$transaction(async (tx) => {
            const cashTx = await tx.transaction.create({
                data: { date: new Date(dto.date), type: 'سلفة سائق', cashOut: dto.amount, treasuryId: treasury.id, createdById, note: dto.note?.trim() || `سلفة (${dto.driverName})` },
            });
            return tx.driverAdvance.create({
                data: { driverName: dto.driverName, date: new Date(dto.date), amount: dto.amount, note: dto.note?.trim() || null, txId: cashTx.id },
            });
        });
    }
    listAdvances(driverName) {
        return this.prisma.driverAdvance.findMany({ where: { driverName }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
    }
    async deleteAdvance(uid) {
        const a = await this.prisma.driverAdvance.findUniqueOrThrow({ where: { uid } });
        if (a.txId)
            await (0, transaction_cascade_1.deleteTransactionAndEffects)(this.prisma, a.txId);
        else
            await this.prisma.driverAdvance.delete({ where: { uid } });
    }
    findOne(uid) {
        return this.prisma.driver.findUniqueOrThrow({ where: { uid } });
    }
    create(dto) {
        return this.prisma.driver.create({ data: dto });
    }
    upsertByName(name, data) {
        const extra = data ? Object.fromEntries(Object.entries(data).filter(([, v]) => !!v)) : {};
        return this.prisma.driver.upsert({
            where: { name },
            create: { name, ...extra },
            update: extra,
        });
    }
    update(uid, dto) {
        return this.prisma.driver.update({ where: { uid }, data: dto });
    }
    remove(uid) {
        return this.prisma.driver.delete({ where: { uid } });
    }
};
exports.DriversRepository = DriversRepository;
exports.DriversRepository = DriversRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DriversRepository);
//# sourceMappingURL=drivers.repository.js.map