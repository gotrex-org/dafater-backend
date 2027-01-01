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
exports.TreasuryRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const local_day_1 = require("../../common/local-day");
const text_search_1 = require("../../common/text-search");
const ACTIVITY_AR = { TRADE: 'تجارة', SHIPPING: 'شحن', SHARED: 'مشترك' };
let TreasuryRepository = class TreasuryRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q, allowedUids) {
        return (0, pagination_1.paginate)(this.prisma.treasuryAccount, q, {
            ...(allowedUids ? { where: { uid: { in: allowedUids } } } : {}),
            orderBy: { name: 'asc' },
        });
    }
    findByUid(uid) {
        return this.prisma.treasuryAccount.findUnique({ where: { uid }, select: { id: true } });
    }
    allNames() {
        return this.prisma.treasuryAccount.findMany({ select: { uid: true, name: true, currency: true }, orderBy: { name: 'asc' } });
    }
    async movements(q, allowedUids) {
        const cashCondition = {
            OR: [
                { cashIn: { gt: 0 } }, { cashOut: { gt: 0 } },
                { cashIn2: { gt: 0 } }, { cashOut2: { gt: 0 } },
            ],
        };
        if (q.treasuryId) {
            if (allowedUids && !allowedUids.includes(q.treasuryId)) {
                throw new common_1.ForbiddenException('غير مصرح لك بالاطلاع على هذه الخزينة');
            }
            const acc = await this.prisma.treasuryAccount.findUnique({ where: { uid: q.treasuryId } });
            const { all, page, pageSize, skip, take } = (0, pagination_1.pageParams)(q);
            if (!acc)
                return (0, pagination_1.buildPage)([], 0, page, pageSize);
            const withBalance = this.applyFilters((await this.accountMovements(acc, cashCondition, false)).reverse(), q);
            const data = all ? withBalance : withBalance.slice(skip, skip + take);
            return (0, pagination_1.buildPage)(data, withBalance.length, page, pageSize);
        }
        const accounts = await this.prisma.treasuryAccount.findMany();
        const perAccount = await Promise.all(accounts.map((acc) => this.accountMovements(acc, cashCondition, true)));
        let merged = perAccount.flat();
        if (allowedUids) {
            const allowedIds = new Set(accounts.filter((a) => allowedUids.includes(a.uid)).map((a) => a.id));
            merged = merged.filter((r) => allowedIds.has(r.treasuryId) || (r.treasuryId2 != null && allowedIds.has(r.treasuryId2)));
        }
        merged = this.applyFilters(merged, q);
        merged.sort((a, b) => {
            const d = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            return d !== 0 ? d : b.id - a.id;
        });
        const { all, page, pageSize, skip, take } = (0, pagination_1.pageParams)(q);
        const data = all ? merged : merged.slice(skip, skip + take);
        return (0, pagination_1.buildPage)(data, merged.length, page, pageSize);
    }
    applyFilters(rows, q) {
        const match = (0, text_search_1.searchMatcher)(q.search);
        if (!match && !q.from && !q.to)
            return rows;
        return rows.filter((t) => {
            const day = (0, local_day_1.localDayOf)(new Date(t.date));
            if (q.from && day < q.from)
                return false;
            if (q.to && day > q.to)
                return false;
            if (!match)
                return true;
            return match([
                t.type, t.note, t.party?.name, t.treasury?.name, t.treasury2?.name, t.category?.name,
                t.createdBy?.name, ACTIVITY_AR[t.activity], day, t.uid, t.invoice?.uid, t.deal?.uid,
                ...(0, text_search_1.numberForms)(t.cashIn), ...(0, text_search_1.numberForms)(t.cashOut), ...(0, text_search_1.numberForms)(t.cashIn2),
                ...(0, text_search_1.numberForms)(t.cashOut2), ...(0, text_search_1.numberForms)(t.balance),
            ]);
        });
    }
    async accountMovements(acc, cashCondition, primaryOnly) {
        const txns = await this.prisma.transaction.findMany({
            where: { AND: [cashCondition, { OR: [{ treasuryId: acc.id }, { treasuryId2: acc.id }] }] },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            include: { treasury: true, treasury2: true, party: true, category: true, invoice: { select: { uid: true } }, deal: { select: { uid: true } }, createdBy: { select: { name: true } } },
        });
        let running = acc.opening || 0;
        const rows = [];
        for (const t of txns) {
            if (t.treasuryId === acc.id)
                running += (t.cashIn || 0) - (t.cashOut || 0);
            if (t.treasuryId2 === acc.id)
                running += (t.cashIn2 || 0) - (t.cashOut2 || 0);
            if (!primaryOnly || t.treasuryId === acc.id)
                rows.push({ ...t, balance: running });
        }
        return rows;
    }
    async expensesByCategory() {
        const grouped = await this.prisma.transaction.groupBy({
            by: ['categoryId'],
            where: { OR: [{ type: 'مصروف' }, { type: 'عمولة' }] },
            _sum: { cashOut: true, expAmt: true },
        });
        const cats = await this.prisma.expenseCategory.findMany();
        const byId = new Map(cats.map((c) => [c.id, c]));
        return grouped.map((g) => {
            const cat = g.categoryId == null ? undefined : byId.get(g.categoryId);
            return {
                categoryId: cat?.uid ?? null,
                category: cat?.name ?? 'غير محدد',
                total: (g._sum.cashOut || 0) + (g._sum.expAmt || 0),
            };
        });
    }
    create(dto) {
        return this.prisma.treasuryAccount.create({ data: dto });
    }
    async update(id, dto) {
        if (dto.currency) {
            const cur = await this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: id }, select: { id: true, currency: true } });
            if (cur.currency !== dto.currency && (await this.countRelatedTransactions(cur.id)) > 0) {
                throw new common_1.BadRequestException('لا يمكن تغيير عملة خزنة عليها حركات. أنشئ خزنة جديدة بالعملة المطلوبة');
            }
        }
        return this.prisma.treasuryAccount.update({ where: { uid: id }, data: dto });
    }
    countRelatedTransactions(id) {
        return this.prisma.transaction.count({ where: { OR: [{ treasuryId: id }, { treasuryId2: id }] } });
    }
    removeCascade(id) {
        return this.prisma.treasuryAccount.delete({ where: { id } });
    }
};
exports.TreasuryRepository = TreasuryRepository;
exports.TreasuryRepository = TreasuryRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TreasuryRepository);
//# sourceMappingURL=treasury.repository.js.map