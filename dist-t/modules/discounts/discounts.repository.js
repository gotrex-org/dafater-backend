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
exports.DiscountsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const DISCOUNT_INCLUDE = { party: true };
const stepOf = (r) => (r === 'MONTHLY' ? 1 : r === 'QUARTERLY' ? 3 : 12);
function occurrencesUpTo(start, r, now) {
    const step = stepOf(r);
    const out = [];
    const d = new Date(start);
    while (d.getTime() <= now.getTime() && out.length < 240) {
        out.push(new Date(d));
        d.setMonth(d.getMonth() + step);
    }
    return out;
}
let DiscountsRepository = class DiscountsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    listSchedules() {
        return this.prisma.discountSchedule.findMany({
            orderBy: [{ createdAt: 'desc' }],
            include: { party: true },
        });
    }
    createSchedule(dto) {
        return this.prisma.discountSchedule.create({
            data: {
                amount: dto.amount ?? 0,
                percent: dto.percent ?? 0,
                cartons: dto.cartons ?? 0,
                cartonPrice: dto.cartonPrice ?? 0,
                recurrence: dto.recurrence,
                startDate: new Date(dto.startDate),
                note: dto.note ?? null,
                party: { connect: { uid: dto.partyId } },
            },
            include: { party: true },
        });
    }
    removeSchedule(uid) {
        return this.prisma.discountSchedule.delete({ where: { uid } });
    }
    async goodsVolume(partyId, from, to, role) {
        const kind = role === 'CLIENT' ? 'SALE' : 'PURCHASE';
        const items = await this.prisma.invoiceItem.findMany({
            where: { invoice: { partyId, kind, fake: false, pending: false, date: { gte: from, lt: to } } },
            select: { qty: true, price: true },
        });
        return items.reduce((s, it) => s + it.qty * it.price, 0);
    }
    async processDue(now = new Date()) {
        const schedules = await this.prisma.discountSchedule.findMany({
            where: { active: true },
            include: { party: { select: { id: true, name: true, role: true } } },
        });
        for (const s of schedules) {
            const occs = occurrencesUpTo(new Date(s.startDate), s.recurrence, now);
            const step = stepOf(s.recurrence);
            let lastKey = s.lastApplied ?? '';
            for (const occ of occs) {
                const key = occ.toISOString().slice(0, 10);
                if (lastKey && key <= lastKey)
                    continue;
                let amount = s.amount;
                if (s.cartons > 0) {
                    amount = s.cartons * s.cartonPrice;
                }
                else if (s.percent > 0) {
                    const prev = new Date(occ);
                    prev.setMonth(prev.getMonth() - step);
                    const base = await this.goodsVolume(s.partyId, prev, occ, s.party.role);
                    amount = (base * s.percent) / 100;
                }
                if (amount > 0.0001) {
                    const isSupplier = s.party.role === 'SUPPLIER';
                    const note = s.note || `خصم دوري على ${s.party.name}`;
                    try {
                        await this.prisma.$transaction(async (tx) => {
                            const discount = await tx.discount.create({
                                data: { date: occ, partyId: s.partyId, amount, note, scheduleId: s.id },
                            });
                            await tx.transaction.create({
                                data: {
                                    date: occ, type: 'خصم', partyId: s.partyId,
                                    note, discountId: discount.id,
                                    ...(isSupplier ? { debit: amount } : { credit: amount }),
                                },
                            });
                        });
                    }
                    catch (e) {
                        if (e?.code !== 'P2002')
                            throw e;
                    }
                }
                lastKey = key;
            }
            if (lastKey && lastKey !== (s.lastApplied ?? '')) {
                await this.prisma.discountSchedule.update({ where: { id: s.id }, data: { lastApplied: lastKey } });
            }
        }
    }
    findAll(q) {
        const where = {};
        if (q.from || q.to)
            where.date = {
                gte: q.from ? new Date(q.from) : undefined,
                lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
            };
        return (0, pagination_1.paginateSearch)(this.prisma.discount, q, {
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: DISCOUNT_INCLUDE,
        }, { party: { select: { name: true } } }, (r) => [r.party?.name]);
    }
    findByUid(id) {
        return this.prisma.discount.findUnique({ where: { uid: id }, select: { id: true } });
    }
    remove(id) {
        return this.prisma.discount.delete({ where: { uid: id } });
    }
    async create(dto, createdById) {
        const base = await this.prisma.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true, role: true } });
        let amount = dto.amount ?? 0;
        let period = null;
        if (dto.percent && dto.percent > 0) {
            const on = new Date(dto.date);
            const from = new Date(on.getFullYear(), on.getMonth(), 1);
            const to = new Date(on.getFullYear(), on.getMonth() + 1, 1);
            amount = ((await this.goodsVolume(base.id, from, to, base.role)) * dto.percent) / 100;
            period = { percent: dto.percent, periodFrom: from, periodTo: to };
        }
        else if (dto.cartons && dto.cartons > 0) {
            amount = dto.cartons * (dto.cartonPrice ?? 0);
        }
        return this.prisma.$transaction(async (tx) => {
            const party = await tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true, name: true, role: true } });
            const discount = await tx.discount.create({
                data: { date: new Date(dto.date), partyId: party.id, amount, note: dto.note ?? null, ...(period ?? {}) },
            });
            const isSupplier = party.role === 'SUPPLIER';
            await tx.transaction.create({
                data: {
                    date: new Date(dto.date),
                    type: 'خصم',
                    partyId: party.id,
                    note: dto.note || `خصم على ${party.name}`,
                    discountId: discount.id,
                    ...(isSupplier ? { debit: amount } : { credit: amount }),
                    ...(createdById ? { createdById } : {}),
                },
            });
            return tx.discount.findUnique({ where: { id: discount.id }, include: DISCOUNT_INCLUDE });
        });
    }
};
exports.DiscountsRepository = DiscountsRepository;
exports.DiscountsRepository = DiscountsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DiscountsRepository);
//# sourceMappingURL=discounts.repository.js.map