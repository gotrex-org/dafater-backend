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
exports.TreasuryClosingsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const pagination_1 = require("../../common/pagination");
const prisma_service_1 = require("../../prisma/prisma.service");
const lookup_names_1 = require("../push/lookup-names");
const treasury_changes_1 = require("../push/treasury-changes");
const closing_changes_1 = require("./closing-changes");
const CHANGED = 'تغيّر رصيد الخزنة أثناء المراجعة. راجع الأرقام ثم أكّد من جديد';
const SNAPSHOT = { isolationLevel: client_1.Prisma.TransactionIsolationLevel.RepeatableRead };
const involves = (id) => client_1.Prisma.sql `${id} IN (
  (e."before"->>'treasuryId')::int, (e."before"->>'treasuryId2')::int,
  (e."after"->>'treasuryId')::int, (e."after"->>'treasuryId2')::int) AND ${id} <> ALL(e."closedFor")`;
let TreasuryClosingsService = class TreasuryClosingsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    status(user) {
        return this.prisma.$transaction(async (tx) => {
            const list = await tx.treasuryAccount.findMany({
                where: { uid: { in: user.closeTreasuryIds ?? [] } }, orderBy: { name: 'asc' },
                select: { id: true, uid: true, name: true, currency: true },
            });
            return Promise.all(list.map((t) => this.describe(tx, t)));
        }, SNAPSHOT);
    }
    history(user, q) {
        const allowed = user.closeTreasuryIds ?? [];
        return (0, pagination_1.paginate)(this.prisma.treasuryClosing, { page: q.page, pageSize: q.pageSize }, {
            where: { treasury: { uid: { in: q.treasuryId ? allowed.filter((u) => u === q.treasuryId) : allowed } } },
            select: { uid: true, system: true, actual: true, oldChanges: true, note: true, createdAt: true },
            orderBy: { id: 'desc' },
        });
    }
    async close(user, dto) {
        if (!user.closeTreasuryIds?.includes(dto.treasuryId))
            throw new common_1.NotFoundException('الخزنة غير موجودة');
        try {
            return await this.prisma.$transaction(async (tx) => {
                const t = await tx.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true } });
                if (!t)
                    throw new common_1.NotFoundException('الخزنة غير موجودة');
                const s = await this.read(tx, t.id);
                if (s.seen !== dto.seen)
                    throw new common_1.ConflictException(CHANGED);
                const closing = await tx.treasuryClosing.create({
                    data: {
                        treasuryId: t.id, userId: user.intId, prevId: s.last?.id ?? 0, system: s.balance, actual: (0, closing_changes_1.round2)(dto.actual),
                        oldChanges: s.changes.filter((c) => c.kind !== 'new').length, note: dto.note?.trim() || null, createdAt: s.now,
                    },
                    select: { uid: true, system: true, actual: true, createdAt: true },
                });
                await tx.$executeRaw `UPDATE "TreasuryEvent" e SET "closedFor" = array_append(e."closedFor", ${t.id}::int) WHERE ${involves(t.id)}`;
                return closing;
            }, SNAPSHOT);
        }
        catch (e) {
            if (e?.code === 'P2002' || e?.code === 'P2034' || e?.meta?.code === '40001')
                throw new common_1.ConflictException(CHANGED);
            throw e;
        }
    }
    async read(tx, treasuryId) {
        const now = new Date();
        const [{ balance }] = await tx.$queryRaw `
      SELECT t."opening"
        + COALESCE((SELECT sum(x."cashIn" - x."cashOut") FROM "Transaction" x WHERE x."treasuryId" = t."id"), 0)
        + COALESCE((SELECT sum(x."cashIn2" - x."cashOut2") FROM "Transaction" x WHERE x."treasuryId2" = t."id"), 0) AS balance
      FROM "TreasuryAccount" t WHERE t."id" = ${treasuryId}`;
        const last = await tx.treasuryClosing.findFirst({ where: { treasuryId }, orderBy: { id: 'desc' } });
        const events = last
            ? await tx.$queryRaw `SELECT e.* FROM "TreasuryEvent" e WHERE ${involves(treasuryId)} ORDER BY e."id"`
            : [];
        return {
            now, last, events, balance: (0, closing_changes_1.round2)(balance),
            changes: last ? (0, closing_changes_1.changesSince)(events, treasuryId, last.createdAt) : [],
            seen: [last?.id ?? 0, events.length, events[events.length - 1]?.id ?? 0, (0, closing_changes_1.round2)(balance)].join(':'),
        };
    }
    async describe(tx, t) {
        const { last, events, balance, changes, seen } = await this.read(tx, t.id);
        const names = await (0, lookup_names_1.lookupNames)(tx, events);
        const sum = (0, closing_changes_1.totals)(changes, t.id);
        return {
            treasuryId: t.uid, name: t.name, currency: t.currency, balance, seen,
            last: last && { system: last.system, actual: last.actual, note: last.note, createdAt: last.createdAt },
            ...sum,
            otherEffect: last ? (0, closing_changes_1.round2)(balance - last.system - sum.cashIn + sum.cashOut - sum.oldEffect) : 0,
            changes: changes.map((c) => ({
                kind: c.kind, at: c.at, delta: c.delta, date: (c.change.after ?? c.change.before).date,
                text: (0, treasury_changes_1.describeChange)(c.change, t.id, t.currency, names), actor: c.actor ?? (0, lookup_names_1.creatorOf)(c.group, names) ?? null,
            })).reverse(),
        };
    }
};
exports.TreasuryClosingsService = TreasuryClosingsService;
exports.TreasuryClosingsService = TreasuryClosingsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TreasuryClosingsService);
//# sourceMappingURL=treasury-closings.service.js.map