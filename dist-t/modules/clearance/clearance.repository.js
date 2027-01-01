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
exports.ClearanceRepository = exports.CLEARANCE_PAY_TYPE = exports.CLEARANCE_EXPENSE_TYPE = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
exports.CLEARANCE_EXPENSE_TYPE = 'جمارك';
exports.CLEARANCE_PAY_TYPE = 'سداد مخلّص';
const MOVEMENT_INCLUDE = {
    party: { select: { uid: true, name: true, role: true } },
    clearanceAgent: { select: { uid: true, name: true } },
    manifest: {
        select: {
            uid: true, no: true, date: true, clientName: true,
            vehicleLabel: true, vehicleNo: true, trailerNo: true,
        },
    },
    category: { select: { uid: true, name: true } },
    treasury: { select: { uid: true, name: true, currency: true } },
};
let ClearanceRepository = class ClearanceRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findManifestByUid(uid) {
        return this.prisma.manifest.findUnique({ where: { uid } });
    }
    findPartyByUid(uid) {
        return this.prisma.party.findUnique({ where: { uid } });
    }
    findTreasuryByUid(uid) {
        return this.prisma.treasuryAccount.findUnique({ where: { uid } });
    }
    findCategoryByUid(uid) {
        return this.prisma.expenseCategory.findUnique({ where: { uid } });
    }
    listAgents(includeArchived = false) {
        return this.prisma.party.findMany({
            where: { role: 'CLEARANCE', ...(includeArchived ? {} : { hidden: false }) },
            select: {
                id: true, uid: true, name: true, phone: true, note: true, opening: true, hidden: true,
                clearanceSupplier: { select: { uid: true, name: true } },
            },
            orderBy: [{ hidden: 'asc' }, { name: 'asc' }],
        });
    }
    createAgent(data) {
        return this.prisma.party.create({
            data: { ...data, role: 'CLEARANCE', type: 'LEDGER' },
            select: { uid: true, name: true, phone: true, note: true, hidden: true, clearanceSupplier: { select: { uid: true, name: true } } },
        });
    }
    updateAgent(id, data) {
        return this.prisma.party.update({
            where: { id },
            data,
            select: { uid: true, name: true, phone: true, note: true, hidden: true, clearanceSupplier: { select: { uid: true, name: true } } },
        });
    }
    countAgentTransactions(partyId) {
        return this.prisma.transaction.count({ where: ofAgent(partyId) });
    }
    deleteAgent(id) {
        return this.prisma.party.delete({ where: { id } });
    }
    async netByParty(partyIds) {
        if (!partyIds.length)
            return new Map();
        const ids = new Set(partyIds);
        const agg = await this.prisma.transaction.groupBy({
            by: ['partyId', 'clearanceAgentId'],
            where: { OR: [{ partyId: { in: partyIds } }, { clearanceAgentId: { in: partyIds } }] },
            _sum: { debit: true, credit: true },
        });
        const net = new Map();
        for (const a of agg) {
            const id = a.clearanceAgentId && ids.has(a.clearanceAgentId) ? a.clearanceAgentId : a.partyId;
            net.set(id, (net.get(id) ?? 0) + (a._sum.debit || 0) - (a._sum.credit || 0));
        }
        return net;
    }
    async netBefore(partyId, before) {
        const agg = await this.prisma.transaction.aggregate({
            where: { ...ofAgent(partyId), date: { lt: before } },
            _sum: { debit: true, credit: true },
        });
        return (agg._sum.debit || 0) - (agg._sum.credit || 0);
    }
    listMovements(where) {
        return this.prisma.transaction.findMany({
            where: {
                type: { in: [exports.CLEARANCE_EXPENSE_TYPE, exports.CLEARANCE_PAY_TYPE] },
                ...(where.agentId ? ofAgent(where.agentId) : {}),
                ...dateRange(where.from, where.to),
            },
            include: MOVEMENT_INCLUDE,
            orderBy: [{ date: 'desc' }, { id: 'desc' }],
        });
    }
    statementRows(partyId, from, to) {
        return this.prisma.transaction.findMany({
            where: { ...ofAgent(partyId), ...dateRange(from, to) },
            include: MOVEMENT_INCLUDE,
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        });
    }
    createMovement(data) {
        return this.prisma.transaction.create({ data: toRow(data), include: MOVEMENT_INCLUDE });
    }
    createMovements(rows) {
        return this.prisma.$transaction(rows.map((r) => this.prisma.transaction.create({ data: toRow(r), include: MOVEMENT_INCLUDE })));
    }
    findMovementByUid(uid) {
        return this.prisma.transaction.findUnique({ where: { uid } });
    }
    findGroup(groupId) {
        return this.prisma.transaction.findMany({ where: { groupId } });
    }
    updateMovements(updates) {
        return this.prisma.$transaction(updates.map((u) => this.prisma.transaction.update({ where: { id: u.id }, data: u.data, include: MOVEMENT_INCLUDE })));
    }
};
exports.ClearanceRepository = ClearanceRepository;
exports.ClearanceRepository = ClearanceRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ClearanceRepository);
function toRow(data) {
    const { debit = 0, credit = 0, cashOut = 0, ...rest } = data;
    return { ...rest, debit, credit, cashOut, activity: 'SHIPPING' };
}
function ofAgent(id) {
    return { OR: [{ partyId: id }, { clearanceAgentId: id }] };
}
function dateRange(from, to) {
    if (!from && !to)
        return {};
    return {
        date: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lt: new Date(to.getTime() + 86400000) } : {}),
        },
    };
}
//# sourceMappingURL=clearance.repository.js.map