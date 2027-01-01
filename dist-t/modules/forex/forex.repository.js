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
exports.ForexRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const transaction_cascade_1 = require("../../common/transaction-cascade");
const agent_rate_1 = require("../../common/agent-rate");
let ForexRepository = class ForexRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAllAgents() {
        return this.prisma.dollarAgent.findMany({ orderBy: { name: 'asc' } });
    }
    findAgentByUid(uid) {
        return this.prisma.dollarAgent.findUnique({ where: { uid } });
    }
    findAgentTxs(agentId) {
        return this.prisma.dollarAgentTx.findMany({
            where: { agentId },
            include: {
                treasury: { select: { uid: true, name: true } },
                party: { select: { uid: true, name: true } },
            },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        });
    }
    findAgentTxsByIdSimple(agentId) {
        return this.prisma.dollarAgentTx.findMany({ where: { agentId } });
    }
    createAgent(dto) {
        return this.prisma.dollarAgent.create({ data: dto });
    }
    updateAgent(id, dto) {
        return this.prisma.dollarAgent.update({ where: { id }, data: dto });
    }
    removeAgent(id) {
        return this.prisma.dollarAgent.delete({ where: { id } });
    }
    findTreasuryByUid(uid) {
        return this.prisma.treasuryAccount.findUnique({ where: { uid }, select: { id: true, uid: true, currency: true } });
    }
    findPartyByUid(uid) {
        return this.prisma.party.findUnique({ where: { uid }, select: { id: true, name: true, role: true, currency: true } });
    }
    async egpIn(agent, treasuryId, dto) {
        return this.prisma.$transaction(async (tx) => {
            const createdTx = await tx.transaction.create({
                data: {
                    date: new Date(dto.date),
                    type: 'دفع لوكيل صرف',
                    treasuryId: treasuryId ?? null,
                    cashOut: dto.egpAmount,
                    note: dto.note ?? `دفع لـ ${agent.name}`,
                },
            });
            return tx.dollarAgentTx.create({
                data: {
                    date: new Date(dto.date),
                    type: 'EGP_IN',
                    egpAmount: dto.egpAmount,
                    note: dto.note,
                    agentId: agent.id,
                    treasuryId,
                    txId: createdTx.id,
                },
                include: { treasury: { select: { uid: true, name: true } }, party: { select: { uid: true, name: true } } },
            });
        });
    }
    async usdOut(agent, party, dto) {
        return this.prisma.$transaction(async (tx) => {
            const createdTx = await tx.transaction.create({
                data: {
                    date: new Date(dto.date),
                    type: 'دفع دولار لمورد',
                    partyId: party.id,
                    debit: dto.usdAmount,
                    exchangeRate: dto.exchangeRate,
                    note: dto.note ?? `توريد ${dto.usdAmount} دولار — سعر ${dto.exchangeRate}`,
                },
            });
            const row = await tx.dollarAgentTx.create({
                data: {
                    date: new Date(dto.date),
                    type: 'USD_OUT',
                    usdAmount: dto.usdAmount,
                    exchangeRate: dto.exchangeRate,
                    note: dto.note,
                    agentId: agent.id,
                    partyId: party.id,
                    txId: createdTx.id,
                },
                include: { treasury: { select: { uid: true, name: true } }, party: { select: { uid: true, name: true } } },
            });
            await (0, agent_rate_1.repriceAgentRows)(tx);
            return row;
        });
    }
    async settle(agent, treasuryId, dto) {
        const signed = dto.direction === 'in' ? dto.egpAmount : -dto.egpAmount;
        return this.prisma.$transaction(async (tx) => {
            const createdTx = treasuryId ? await tx.transaction.create({
                data: {
                    date: new Date(dto.date),
                    type: 'تسوية وكيل صرف',
                    treasuryId,
                    cashIn: dto.direction === 'in' ? dto.egpAmount : 0,
                    cashOut: dto.direction === 'out' ? dto.egpAmount : 0,
                    note: dto.note ?? `تسوية ${agent.name}`,
                },
            }) : null;
            return tx.dollarAgentTx.create({
                data: {
                    date: new Date(dto.date),
                    type: 'SETTLE',
                    egpAmount: signed,
                    note: dto.note,
                    agentId: agent.id,
                    treasuryId,
                    txId: createdTx?.id ?? null,
                },
                include: { treasury: { select: { uid: true, name: true } }, party: { select: { uid: true, name: true } } },
            });
        });
    }
    findAgentTxByUid(uid) {
        return this.prisma.dollarAgentTx.findUnique({ where: { uid } });
    }
    async updateAgentTx(id, dto, treasuryId, partyId) {
        return this.prisma.$transaction(async (tx) => {
            const cur = await tx.dollarAgentTx.findUniqueOrThrow({ where: { id }, include: { agent: { select: { name: true } } } });
            const date = dto.date !== undefined ? new Date(dto.date) : cur.date;
            const note = dto.note !== undefined ? (dto.note.trim() || null) : cur.note;
            const tId = treasuryId !== undefined ? treasuryId : cur.treasuryId;
            const a = { date, note };
            const t = { date };
            if (cur.type === 'EGP_IN') {
                const egp = dto.egpAmount ?? cur.egpAmount;
                Object.assign(a, { egpAmount: egp, treasuryId: tId });
                Object.assign(t, { cashOut: egp, treasuryId: tId, note: note ?? `دفع لـ ${cur.agent.name}` });
            }
            else if (cur.type === 'USD_OUT') {
                const usd = dto.usdAmount ?? cur.usdAmount;
                const rate = dto.exchangeRate ?? cur.exchangeRate;
                const pId = partyId ?? cur.partyId;
                Object.assign(a, { usdAmount: usd, exchangeRate: rate, partyId: pId });
                Object.assign(t, { debit: usd, exchangeRate: rate, partyId: pId, note: note ?? `توريد ${usd} دولار — سعر ${rate}` });
            }
            else {
                const dir = dto.direction ?? (cur.egpAmount >= 0 ? 'in' : 'out');
                const egp = dto.egpAmount ?? Math.abs(cur.egpAmount);
                Object.assign(a, { egpAmount: dir === 'in' ? egp : -egp, treasuryId: tId });
                Object.assign(t, {
                    cashIn: dir === 'in' ? egp : 0, cashOut: dir === 'out' ? egp : 0,
                    treasuryId: tId, note: note ?? `تسوية ${cur.agent.name}`,
                });
                if (!cur.txId && tId) {
                    const created = await tx.transaction.create({ data: { ...t, type: 'تسوية وكيل صرف' } });
                    a.txId = created.id;
                }
            }
            if (cur.txId)
                await tx.transaction.update({ where: { id: cur.txId }, data: t });
            const row = await tx.dollarAgentTx.update({
                where: { id },
                data: a,
                include: { treasury: { select: { uid: true, name: true } }, party: { select: { uid: true, name: true } } },
            });
            if (cur.type === 'USD_OUT')
                await (0, agent_rate_1.repriceAgentRows)(tx);
            return row;
        });
    }
    async deleteAgentTx(id) {
        const agentTx = await this.prisma.dollarAgentTx.findUniqueOrThrow({ where: { id } });
        if (agentTx.txId) {
            await (0, transaction_cascade_1.deleteTransactionAndEffects)(this.prisma, agentTx.txId);
        }
        else {
            await this.prisma.dollarAgentTx.delete({ where: { id } });
        }
        if (agentTx.type === 'USD_OUT')
            await (0, agent_rate_1.repriceAgentRows)(this.prisma);
    }
};
exports.ForexRepository = ForexRepository;
exports.ForexRepository = ForexRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ForexRepository);
//# sourceMappingURL=forex.repository.js.map