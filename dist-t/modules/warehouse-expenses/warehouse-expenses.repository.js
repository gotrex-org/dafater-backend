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
exports.WarehouseExpensesRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const SCHEDULE_INCLUDE = { warehouse: { select: { uid: true, name: true } }, category: { select: { uid: true, name: true } } };
function monthlyOccurrences(start, day, now) {
    const out = [];
    let y = start.getFullYear();
    let m = start.getMonth();
    while (out.length < 240) {
        const daysInMonth = new Date(y, m + 1, 0).getDate();
        const d = new Date(y, m, Math.min(day, daysInMonth));
        if (d.getTime() > now.getTime())
            break;
        out.push(d);
        m += 1;
        if (m > 11) {
            m = 0;
            y += 1;
        }
    }
    return out;
}
let WarehouseExpensesRepository = class WarehouseExpensesRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    listSchedules() {
        return this.prisma.warehouseExpenseSchedule.findMany({
            orderBy: [{ createdAt: 'desc' }],
            include: SCHEDULE_INCLUDE,
        });
    }
    async createSchedule(dto) {
        return this.prisma.warehouseExpenseSchedule.create({
            data: {
                title: dto.title,
                amount: dto.amount,
                dayOfMonth: dto.dayOfMonth ?? 1,
                active: dto.active ?? true,
                warehouse: dto.warehouseId ? { connect: { uid: dto.warehouseId } } : undefined,
                category: dto.categoryId ? { connect: { uid: dto.categoryId } } : undefined,
            },
            include: SCHEDULE_INCLUDE,
        });
    }
    removeSchedule(uid) {
        return this.prisma.warehouseExpenseSchedule.delete({ where: { uid } });
    }
    async processDue(now = new Date()) {
        const schedules = await this.prisma.warehouseExpenseSchedule.findMany({ where: { active: true } });
        for (const s of schedules) {
            if (s.amount <= 0.0001)
                continue;
            const occs = monthlyOccurrences(new Date(s.createdAt), s.dayOfMonth, now);
            let lastKey = s.lastApplied ?? '';
            for (const occ of occs) {
                const key = `${occ.getFullYear()}-${String(occ.getMonth() + 1).padStart(2, '0')}`;
                if (lastKey && key <= lastKey)
                    continue;
                await this.prisma.warehouseExpenseDue.upsert({
                    where: { scheduleId_period: { scheduleId: s.id, period: key } },
                    update: {},
                    create: { scheduleId: s.id, period: key, title: s.title, amount: s.amount },
                });
                lastKey = key;
            }
            if (lastKey && lastKey !== (s.lastApplied ?? '')) {
                await this.prisma.warehouseExpenseSchedule.update({ where: { id: s.id }, data: { lastApplied: lastKey } });
            }
        }
    }
    listOpenDues() {
        return this.prisma.warehouseExpenseDue.findMany({
            where: { paid: false },
            orderBy: [{ period: 'asc' }, { createdAt: 'asc' }],
            include: { schedule: { select: { warehouse: { select: { name: true } }, category: { select: { name: true } } } } },
        });
    }
    countOpenDues() {
        return this.prisma.warehouseExpenseDue.count({ where: { paid: false } });
    }
    async payDue(uid, treasuryUid, createdById) {
        const due = await this.prisma.warehouseExpenseDue.findUnique({
            where: { uid },
            include: { schedule: { select: { warehouseId: true, categoryId: true } } },
        });
        if (!due)
            throw new common_1.NotFoundException('الاستحقاق غير موجود');
        if (due.paid)
            throw new common_1.BadRequestException('البند مدفوع بالفعل');
        const treasury = await this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: treasuryUid }, select: { id: true } });
        return this.prisma.$transaction(async (tx) => {
            await tx.transaction.create({
                data: {
                    date: new Date(), type: 'مصروف مخزن',
                    cashOut: due.amount, note: `${due.title} (${due.period})`,
                    warehouseId: due.schedule.warehouseId,
                    treasuryId: treasury.id,
                    ...(due.schedule.categoryId ? { categoryId: due.schedule.categoryId } : {}),
                    ...(createdById ? { createdById } : {}),
                },
            });
            return tx.warehouseExpenseDue.update({ where: { id: due.id }, data: { paid: true, paidAt: new Date() } });
        });
    }
};
exports.WarehouseExpensesRepository = WarehouseExpensesRepository;
exports.WarehouseExpensesRepository = WarehouseExpensesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WarehouseExpensesRepository);
//# sourceMappingURL=warehouse-expenses.repository.js.map