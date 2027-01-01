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
exports.RemindersService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const MS_DAY = 86400000;
const ADVANCE_DAYS = 5;
let RemindersService = class RemindersService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    ymOf(d) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    occurrence(r, now) {
        const adv = ADVANCE_DAYS * MS_DAY;
        if (r.recurrence === client_1.ReminderRecurrence.ONCE) {
            if (!r.date)
                return { target: null, occKey: 'once', due: false };
            const target = new Date(r.date);
            return { target, occKey: 'once', due: !r.doneAt && now.getTime() >= target.getTime() - adv };
        }
        const day = Math.min(Math.max(r.dayOfMonth || 1, 1), 28);
        const thisTarget = new Date(now.getFullYear(), now.getMonth(), day);
        const thisYM = this.ymOf(thisTarget);
        if (r.doneMonth !== thisYM) {
            return { target: thisTarget, occKey: thisYM, due: now.getTime() >= thisTarget.getTime() - adv };
        }
        const nextTarget = new Date(now.getFullYear(), now.getMonth() + 1, day);
        return { target: nextTarget, occKey: this.ymOf(nextTarget), due: now.getTime() >= nextTarget.getTime() - adv };
    }
    computed(r, now) {
        const occ = this.occurrence(r, now);
        const nextDate = occ.target ? occ.target.toISOString().slice(0, 10) : null;
        const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const daysUntil = occ.target
            ? Math.round((new Date(occ.target.getFullYear(), occ.target.getMonth(), occ.target.getDate()).getTime() - startToday) / MS_DAY)
            : null;
        return { ...r, due: occ.due, nextDate, daysUntil };
    }
    async findAll(ownerId) {
        const now = new Date();
        const rows = await this.prisma.reminder.findMany({
            where: { ownerId },
            orderBy: [{ createdAt: 'desc' }],
        });
        const list = rows.map((r) => this.computed(r, now));
        list.sort((a, b) => Number(b.due) - Number(a.due) || (a.nextDate || '').localeCompare(b.nextDate || ''));
        return list;
    }
    async dueCount(ownerId) {
        const list = await this.findAll(ownerId);
        return { count: list.filter((r) => r.due).length };
    }
    create(ownerId, dto) {
        return this.prisma.reminder.create({
            data: {
                ownerId,
                title: dto.title,
                kind: dto.kind,
                amount: dto.amount ?? 0,
                recurrence: dto.recurrence,
                dayOfMonth: dto.recurrence === client_1.ReminderRecurrence.MONTHLY ? dto.dayOfMonth ?? 1 : null,
                date: dto.recurrence === client_1.ReminderRecurrence.ONCE && dto.date ? new Date(dto.date) : null,
                note: dto.note ?? null,
            },
        });
    }
    async own(uid, ownerId) {
        const r = await this.prisma.reminder.findUnique({ where: { uid } });
        if (!r)
            throw new common_1.NotFoundException('Reminder not found');
        if (r.ownerId !== ownerId)
            throw new common_1.ForbiddenException('غير مصرح لك');
        return r;
    }
    async update(uid, ownerId, dto) {
        await this.own(uid, ownerId);
        return this.prisma.reminder.update({
            where: { uid },
            data: {
                ...(dto.title !== undefined ? { title: dto.title } : {}),
                ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
                ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
                ...(dto.recurrence !== undefined ? { recurrence: dto.recurrence } : {}),
                ...(dto.dayOfMonth !== undefined ? { dayOfMonth: dto.dayOfMonth } : {}),
                ...(dto.date !== undefined ? { date: dto.date ? new Date(dto.date) : null } : {}),
                ...(dto.note !== undefined ? { note: dto.note } : {}),
            },
        });
    }
    async markDone(uid, ownerId) {
        const r = await this.own(uid, ownerId);
        const now = new Date();
        if (r.recurrence === client_1.ReminderRecurrence.ONCE) {
            return this.prisma.reminder.update({ where: { uid }, data: { doneAt: now } });
        }
        const occ = this.occurrence(r, now);
        return this.prisma.reminder.update({ where: { uid }, data: { doneMonth: occ.occKey } });
    }
    async undo(uid, ownerId) {
        await this.own(uid, ownerId);
        return this.prisma.reminder.update({ where: { uid }, data: { doneAt: null, doneMonth: null } });
    }
    async remove(uid, ownerId) {
        await this.own(uid, ownerId);
        return this.prisma.reminder.delete({ where: { uid } });
    }
};
exports.RemindersService = RemindersService;
exports.RemindersService = RemindersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], RemindersService);
//# sourceMappingURL=reminders.service.js.map