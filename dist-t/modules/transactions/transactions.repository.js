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
exports.TransactionsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const transaction_cascade_1 = require("../../common/transaction-cascade");
const TXN_INCLUDE = { party: true, treasury: true, treasury2: true, category: true, manifest: { select: { uid: true, no: true, vehicleNo: true, trailerNo: true } }, warehouse: { select: { name: true, uid: true } }, invoice: { select: { uid: true } }, deal: { select: { uid: true } }, createdBy: { select: { name: true } } };
let TransactionsRepository = class TransactionsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    list(q, createdByIntId) {
        const where = {};
        if (createdByIntId)
            where.createdById = createdByIntId;
        if (q.from || q.to)
            where.date = {
                gte: q.from ? new Date(q.from) : undefined,
                lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
            };
        return (0, pagination_1.paginateSearch)(this.prisma.transaction, q, {
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: TXN_INCLUDE,
        }, { type: true, note: true, party: { select: { name: true } } }, (r) => [r.type, r.note, r.party?.name]);
    }
    create(data) {
        return this.prisma.transaction.create({ data, include: TXN_INCLUDE });
    }
    createPair(a, b) {
        return this.prisma.$transaction([
            this.prisma.transaction.create({ data: a, include: TXN_INCLUDE }),
            this.prisma.transaction.create({ data: b, include: TXN_INCLUDE }),
        ]);
    }
    createMany(data) {
        return this.prisma.transaction.createMany({ data });
    }
    createAtomic(datas) {
        return this.prisma.$transaction(datas.map((d) => this.prisma.transaction.create({ data: d, include: TXN_INCLUDE })));
    }
    findPartyByUid(uid) {
        return this.prisma.party.findUniqueOrThrow({ where: { uid }, select: { id: true, name: true, currency: true } });
    }
    findTreasuryByUid(uid) {
        return this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid }, select: { id: true } });
    }
    pendingList() {
        return this.prisma.transaction.findMany({
            where: { pending: true },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: { treasury: true },
        });
    }
    findByUid(uid) {
        return this.prisma.transaction.findUniqueOrThrow({ where: { uid }, include: TXN_INCLUDE });
    }
    updatePending(uid, partyUid, cashIn, groupId) {
        return this.prisma.transaction.update({
            where: { uid },
            data: {
                party: { connect: { uid: partyUid } },
                credit: cashIn,
                type: 'تحصيل',
                pending: false,
                expAmt: 0,
                ...(groupId ? { groupId } : {}),
            },
            include: TXN_INCLUDE,
        });
    }
    async update(id, dto) {
        const txn = await this.prisma.transaction.findUniqueOrThrow({ where: { uid: id } });
        const data = {};
        if (dto.date !== undefined)
            data.date = new Date(dto.date);
        if (dto.note !== undefined)
            data.note = dto.note;
        if (dto.clientNote !== undefined)
            data.clientNote = dto.clientNote || null;
        if (dto.partyId !== undefined) {
            if (dto.partyId) {
                const party = await this.prisma.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true } });
                data.partyId = party.id;
            }
            else {
                data.partyId = null;
            }
            if (data.partyId !== txn.partyId)
                data.clearanceAgentId = null;
        }
        if (dto.treasuryId !== undefined) {
            if (dto.treasuryId) {
                const treasury = await this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { id: true } });
                data.treasuryId = treasury.id;
            }
            else {
                data.treasuryId = null;
            }
        }
        if (dto.amount !== undefined && dto.amount > 0) {
            const amt = dto.amount;
            const origDebit = Number(txn.debit) || 0;
            const origCredit = Number(txn.credit) || 0;
            const origCashIn = Number(txn.cashIn) || 0;
            const origCashOut = Number(txn.cashOut) || 0;
            const origCashIn2 = Number(txn.cashIn2) || 0;
            const origCashOut2 = Number(txn.cashOut2) || 0;
            if (origDebit > 0)
                data.debit = amt;
            if (origCredit > 0)
                data.credit = amt;
            if (origCashIn > 0)
                data.cashIn = origCredit > 0 ? (amt / origCredit) * origCashIn : amt;
            if (origCashOut > 0)
                data.cashOut = origDebit > 0 ? (amt / origDebit) * origCashOut : amt;
            if (!origDebit && !origCredit && !origCashIn && !origCashOut && Number(txn.expAmt) > 0)
                data.expAmt = amt;
            const base = origCashOut || origCashIn || origDebit || origCredit || 0;
            if (origCashIn2 > 0)
                data.cashIn2 = base > 0 ? (amt / base) * origCashIn2 : amt;
            if (origCashOut2 > 0)
                data.cashOut2 = base > 0 ? (amt / base) * origCashOut2 : amt;
        }
        const updated = await this.prisma.transaction.update({
            where: { uid: id },
            data,
            include: { party: true, treasury: true, treasury2: true, category: true },
        });
        if (txn.type === 'truckWeightDiff' && data.debit !== undefined) {
            await this.prisma.driverTrip.updateMany({
                where: { weightDiffTxId: txn.id },
                data: { weightDiffAmount: data.debit },
            });
        }
        const agentTx = await this.prisma.dollarAgentTx.findFirst({ where: { txId: txn.id } });
        if (agentTx) {
            const sync = {};
            if (data.date !== undefined)
                sync.date = data.date;
            if (data.note !== undefined)
                sync.note = data.note;
            if (agentTx.type === 'EGP_IN') {
                if (data.cashOut !== undefined)
                    sync.egpAmount = Number(updated.cashOut) || 0;
                if (data.treasuryId !== undefined)
                    sync.treasuryId = data.treasuryId;
            }
            else if (agentTx.type === 'SETTLE') {
                if (data.cashIn !== undefined)
                    sync.egpAmount = Number(updated.cashIn) || 0;
                if (data.cashOut !== undefined)
                    sync.egpAmount = -(Number(updated.cashOut) || 0);
                if (data.treasuryId !== undefined)
                    sync.treasuryId = data.treasuryId;
            }
            else if (agentTx.type === 'USD_OUT') {
                if (data.debit !== undefined)
                    sync.usdAmount = Number(updated.debit) || 0;
                if (data.partyId !== undefined)
                    sync.partyId = data.partyId;
            }
            if (Object.keys(sync).length) {
                await this.prisma.dollarAgentTx.update({ where: { id: agentTx.id }, data: sync });
            }
        }
        return updated;
    }
    async remove(id) {
        const txn = await this.prisma.transaction.findUniqueOrThrow({ where: { uid: id } });
        await (0, transaction_cascade_1.deleteTransactionAndEffects)(this.prisma, txn.id);
        return txn;
    }
};
exports.TransactionsRepository = TransactionsRepository;
exports.TransactionsRepository = TransactionsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TransactionsRepository);
//# sourceMappingURL=transactions.repository.js.map