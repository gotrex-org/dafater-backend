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
exports.ClearanceService = void 0;
const common_1 = require("@nestjs/common");
const transaction_cascade_1 = require("../../common/transaction-cascade");
const agent_rate_1 = require("../../common/agent-rate");
const prisma_service_1 = require("../../prisma/prisma.service");
const clearance_repository_1 = require("./clearance.repository");
let ClearanceService = class ClearanceService {
    constructor(repo, prisma) {
        this.repo = repo;
        this.prisma = prisma;
    }
    async agents(includeArchived = false) {
        const agents = await this.repo.listAgents(includeArchived);
        return agents.map(({ clearanceSupplier, ...a }) => ({ ...a, supplier: clearanceSupplier }));
    }
    async createAgent(dto) {
        const name = dto.name.trim();
        const dup = await this.prisma.party.findFirst({ where: { name, role: 'CLEARANCE' } });
        if (dup)
            throw new common_1.ConflictException(dup.hidden ? 'يوجد مكتب مؤرشف بنفس الاسم. يمكن استعادته من المكاتب المؤرشفة' : 'يوجد مكتب تخليص بنفس الاسم');
        return this.repo.createAgent({
            name, phone: dto.phone?.trim() || null, note: dto.note?.trim() || null,
            clearanceSupplierId: await this.resolveSupplier(dto.supplierId, 'EGP'),
        });
    }
    async updateAgent(uid, dto) {
        const agent = await this.requireAgent(uid, true);
        if (dto.name !== undefined) {
            const dup = await this.prisma.party.findFirst({ where: { name: dto.name.trim(), role: 'CLEARANCE', NOT: { id: agent.id } } });
            if (dup)
                throw new common_1.ConflictException('يوجد مكتب تخليص بنفس الاسم');
        }
        return this.repo.updateAgent(agent.id, {
            ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
            ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
            ...(dto.note !== undefined ? { note: dto.note.trim() || null } : {}),
            ...(dto.supplierId !== undefined ? { clearanceSupplierId: await this.resolveSupplier(dto.supplierId, agent.currency) } : {}),
        });
    }
    async archiveAgent(uid, archived) {
        const agent = await this.requireAgent(uid, true);
        return this.repo.updateAgent(agent.id, { hidden: archived });
    }
    async deleteAgent(uid) {
        const agent = await this.requireAgent(uid, true);
        const n = await this.repo.countAgentTransactions(agent.id);
        if (n > 0 || (agent.opening || 0) !== 0) {
            throw new common_1.ConflictException(`المكتب عليه ${n} حركة، لذلك لا يمكن حذفه. يمكن أرشفته بدلاً من الحذف`);
        }
        await this.repo.deleteAgent(agent.id);
        return { ok: true };
    }
    async list(q) {
        let agentId;
        if (q.agentId)
            agentId = (await this.requireAgent(q.agentId, true)).id;
        const movements = await this.repo.listMovements({
            agentId,
            from: q.from ? new Date(q.from) : undefined,
            to: q.to ? new Date(q.to) : undefined,
        });
        const agents = await this.repo.listAgents(q.archived === '1');
        const net = await this.repo.netByParty(agents.map((a) => a.id));
        const totals = new Map();
        for (const m of movements) {
            const id = m.clearanceAgentId ?? m.partyId;
            if (!id)
                continue;
            const t = totals.get(id) ?? { expenses: 0, paid: 0 };
            if (m.type === clearance_repository_1.CLEARANCE_EXPENSE_TYPE)
                t.expenses += m.credit;
            else
                t.paid += m.debit;
            totals.set(id, t);
        }
        return {
            movements,
            agents: agents.map((a) => ({
                uid: a.uid,
                name: a.name,
                phone: a.phone,
                note: a.note,
                hidden: a.hidden,
                supplier: a.clearanceSupplier,
                expenses: totals.get(a.id)?.expenses ?? 0,
                paid: totals.get(a.id)?.paid ?? 0,
                due: -((a.opening || 0) + (net.get(a.id) ?? 0)),
            })),
        };
    }
    async statement(uid, q) {
        const agent = await this.requireAgent(uid, true);
        const supplier = agent.clearanceSupplierId
            ? await this.prisma.party.findUnique({ where: { id: agent.clearanceSupplierId }, select: { uid: true, name: true } })
            : null;
        const from = q.from ? new Date(q.from) : undefined;
        const to = q.to ? new Date(q.to) : undefined;
        const before = from ? await this.repo.netBefore(agent.id, from) : 0;
        let balance = -((agent.opening || 0) + before);
        const opening = balance;
        const rows = (await this.repo.statementRows(agent.id, from, to)).map((t) => {
            balance += (t.credit || 0) - (t.debit || 0);
            return { ...t, balance };
        });
        return {
            agent: { uid: agent.uid, name: agent.name, phone: agent.phone, note: agent.note, hidden: agent.hidden, supplier },
            opening,
            rows: rows.reverse(),
            totals: {
                expenses: rows.reduce((s, r) => s + (r.credit || 0), 0),
                paid: rows.reduce((s, r) => s + (r.debit || 0), 0),
            },
            closing: balance,
        };
    }
    async addExpense(dto, userIntId) {
        if (dto.supplierId) {
            const manifest = await this.requireOurManifest(dto.manifestId);
            const supplier = await this.requireEgpSupplier(dto.supplierId);
            const categoryId = await this.resolveCategory(dto.categoryId);
            return this.repo.createMovement({
                ...this.expenseRow(dto, manifest, supplier, supplier, categoryId),
                clearanceAgentId: null,
                ...(userIntId ? { createdById: userIntId } : {}),
            });
        }
        const { manifest, agent, ledger, categoryId } = await this.expenseParts(dto);
        const tx = await this.repo.createMovement({
            ...this.expenseRow(dto, manifest, agent, ledger, categoryId),
            ...(userIntId ? { createdById: userIntId } : {}),
        });
        await this.pinAgentOnManifest(manifest, agent.id);
        return tx;
    }
    async addCashExpense(dto, userIntId) {
        const { manifest, agent, ledger, categoryId } = await this.expenseParts(dto);
        const treasury = await this.requireTreasury(dto.treasuryId);
        const rate = await this.rateFor(ledger.currency, treasury.currency, new Date(dto.date));
        const cashOut = this.fromLedger(dto.amount, ledger.currency, treasury.currency, rate);
        const groupId = crypto.randomUUID();
        const by = userIntId ? { createdById: userIntId } : {};
        const [exp] = await this.repo.createMovements([
            { ...this.expenseRow(dto, manifest, agent, ledger, categoryId), groupId, ...by },
            {
                date: new Date(dto.date), type: clearance_repository_1.CLEARANCE_PAY_TYPE, partyId: ledger.id, clearanceAgentId: agent.id,
                debit: dto.amount, cashOut, treasuryId: treasury.id,
                ...(rate ? { exchangeRate: rate, agentPriced: true } : {}),
                note: `تخليص نقدي كشف ${manifest.no}${this.viaAgent(agent, ledger)}`,
                groupId, ...by,
            },
        ]);
        await this.pinAgentOnManifest(manifest, agent.id);
        return exp;
    }
    async pay(dto, userIntId) {
        const agent = await this.requireAgent(dto.agentId);
        const ledgerParty = await this.ledgerOf(agent);
        const treasury = await this.requireTreasury(dto.treasuryId);
        const rate = await this.rateFor(ledgerParty.currency, treasury.currency, new Date(dto.date));
        const ledger = this.toLedger(dto.amount, treasury.currency, ledgerParty.currency, rate);
        return this.repo.createMovement({
            date: new Date(dto.date),
            type: clearance_repository_1.CLEARANCE_PAY_TYPE,
            partyId: ledgerParty.id,
            clearanceAgentId: agent.id,
            debit: ledger,
            cashOut: dto.amount,
            treasuryId: treasury.id,
            ...(rate ? { exchangeRate: rate, agentPriced: true } : {}),
            note: dto.note?.trim() || `دفعة لمكتب التخليص ${agent.name}${ledgerParty.id !== agent.id ? ` (حساب المورد ${ledgerParty.name})` : ''}`,
            ...(userIntId ? { createdById: userIntId } : {}),
        });
    }
    async updateMovement(uid, dto) {
        const tx = await this.repo.findMovementByUid(uid);
        if (!tx)
            throw new common_1.NotFoundException('الحركة غير موجودة');
        this.assertClearanceType(tx.type);
        const legs = tx.groupId ? await this.repo.findGroup(tx.groupId) : [tx];
        const exp = legs.find((t) => t.type === clearance_repository_1.CLEARANCE_EXPENSE_TYPE);
        const pay = legs.find((t) => t.type === clearance_repository_1.CLEARANCE_PAY_TYPE);
        const currentAgentId = tx.clearanceAgentId ?? tx.partyId;
        const picked = dto.agentId ? await this.requireAgent(dto.agentId, true) : null;
        const newAgent = picked && picked.id !== currentAgentId ? picked : null;
        if (newAgent?.hidden)
            throw new common_1.BadRequestException(`المكتب ${newAgent.name} مؤرشف. استعده أولاً`);
        const toSupplier = dto.supplierId && exp && !pay ? await this.requireEgpSupplier(dto.supplierId) : null;
        const ledgerParty = toSupplier ?? (newAgent
            ? await this.ledgerOf(newAgent)
            : await this.prisma.party.findUniqueOrThrow({ where: { id: tx.partyId } }));
        const pinAgentId = toSupplier ? null : newAgent?.id ?? tx.clearanceAgentId;
        const date = dto.date ? new Date(dto.date) : undefined;
        const common = {
            ...(date ? { date } : {}),
            ...(toSupplier ? { partyId: toSupplier.id, clearanceAgentId: null } : newAgent ? { partyId: ledgerParty.id, clearanceAgentId: newAgent.id } : {}),
        };
        const updates = [];
        let manifest = null;
        if (exp) {
            const data = { ...common };
            if (dto.manifestId !== undefined) {
                manifest = await this.requireOurManifest(dto.manifestId);
                data.manifestId = manifest.id;
            }
            if (dto.categoryId !== undefined)
                data.categoryId = dto.categoryId ? (await this.resolveCategory(dto.categoryId)) ?? null : null;
            if (dto.amount !== undefined)
                data.credit = dto.amount;
            if (dto.note !== undefined)
                data.note = dto.note.trim() || exp.note;
            updates.push({ id: exp.id, data });
        }
        if (pay) {
            const data = { ...common };
            const treasury = dto.treasuryId
                ? await this.requireTreasury(dto.treasuryId)
                : pay.treasuryId ? await this.prisma.treasuryAccount.findUniqueOrThrow({ where: { id: pay.treasuryId } }) : null;
            if (!treasury)
                throw new common_1.BadRequestException('اختر الخزنة');
            const rate = await this.rateFor(ledgerParty.currency, treasury.currency, dto.date ? new Date(dto.date) : pay.date);
            if (exp) {
                const ledger = dto.amount ?? exp.credit;
                const cashOut = this.fromLedger(ledger, ledgerParty.currency, treasury.currency, rate);
                Object.assign(data, { debit: ledger, cashOut, treasuryId: treasury.id, exchangeRate: rate ?? 0, agentPriced: !!rate });
            }
            else {
                const cash = dto.amount ?? pay.cashOut;
                const ledger = this.toLedger(cash, treasury.currency, ledgerParty.currency, rate);
                Object.assign(data, { debit: ledger, cashOut: cash, treasuryId: treasury.id, exchangeRate: rate ?? 0, agentPriced: !!rate });
                if (dto.note !== undefined)
                    data.note = dto.note.trim() || pay.note;
            }
            updates.push({ id: pay.id, data });
        }
        const [first] = await this.repo.updateMovements(updates);
        if (manifest && pinAgentId)
            await this.pinAgentOnManifest(manifest, pinAgentId);
        return first;
    }
    async remove(uid) {
        const tx = await this.repo.findMovementByUid(uid);
        if (!tx)
            throw new common_1.NotFoundException('الحركة غير موجودة');
        this.assertClearanceType(tx.type);
        await (0, transaction_cascade_1.deleteTransactionAndEffects)(this.prisma, tx.id);
        return { ok: true };
    }
    async expenseParts(dto) {
        const manifest = await this.requireOurManifest(dto.manifestId);
        if (!dto.agentId)
            throw new common_1.BadRequestException('اختر مكتب التخليص');
        const agent = await this.requireAgent(dto.agentId);
        const ledger = await this.ledgerOf(agent);
        const categoryId = await this.resolveCategory(dto.categoryId);
        return { manifest, agent, ledger, categoryId };
    }
    expenseRow(dto, manifest, agent, ledger, categoryId) {
        const vehicle = [manifest.vehicleNo, manifest.trailerNo].filter(Boolean).join(' / ');
        const note = dto.note?.trim() || `جمرك وتخليص كشف ${manifest.no}${vehicle ? ` — ${vehicle}` : ''}`;
        return {
            date: new Date(dto.date),
            type: clearance_repository_1.CLEARANCE_EXPENSE_TYPE,
            partyId: ledger.id,
            clearanceAgentId: agent.id,
            credit: dto.amount,
            manifestId: manifest.id,
            ...(categoryId ? { categoryId } : {}),
            note: `${note}${this.viaAgent(agent, ledger)}`,
        };
    }
    async ledgerOf(agent) {
        if (!agent.clearanceSupplierId)
            return agent;
        return this.prisma.party.findUniqueOrThrow({ where: { id: agent.clearanceSupplierId } });
    }
    viaAgent(agent, ledger) {
        return ledger.id !== agent.id ? ` — مكتب ${agent.name}` : '';
    }
    async resolveSupplier(uid, officeCurrency) {
        if (!uid)
            return null;
        const supplier = await this.repo.findPartyByUid(uid);
        if (!supplier)
            throw new common_1.NotFoundException('المورد غير موجود');
        if (supplier.role !== 'SUPPLIER')
            throw new common_1.BadRequestException(`${supplier.name} غير مسجل كمورد`);
        if (supplier.currency !== officeCurrency) {
            throw new common_1.BadRequestException(`عملة حساب المورد  تختلف عن عملة المكتب. لا يمكن الربط`);
        }
        return supplier.id;
    }
    async requireEgpSupplier(uid) {
        const supplier = await this.repo.findPartyByUid(uid);
        if (!supplier)
            throw new common_1.NotFoundException('المورد غير موجود');
        if (supplier.role !== 'SUPPLIER')
            throw new common_1.BadRequestException(`${supplier.name} غير مسجل كمورد`);
        if (supplier.currency === 'USD')
            throw new common_1.BadRequestException('لا يمكن إضافة جمرك بالجنيه على حساب مورد بالدولار');
        return supplier;
    }
    async pinAgentOnManifest(manifest, agentId) {
        if (!manifest.clearingAgentId) {
            await this.prisma.manifest.update({ where: { id: manifest.id }, data: { clearingAgentId: agentId } });
        }
    }
    async requireOurManifest(uid) {
        const manifest = await this.repo.findManifestByUid(uid);
        if (!manifest)
            throw new common_1.NotFoundException('الكشف غير موجود');
        if (manifest.vehicleSource !== 'OURS') {
            throw new common_1.BadRequestException(`كشف رقم ${manifest.no} خروجه من مكتب شحن، وليس له تخليص وجمارك عندنا`);
        }
        return manifest;
    }
    async rateFor(ledgerCur, treasuryCur, date) {
        return ledgerCur === treasuryCur ? undefined : (0, agent_rate_1.requireAgentRate)(this.prisma, date);
    }
    toLedger(amount, treasuryCur, agentCur, rate) {
        if (treasuryCur === agentCur)
            return amount;
        if (!rate)
            throw new common_1.BadRequestException('اكتب سعر صرف الدولار');
        return treasuryCur === 'USD' ? amount * rate : amount / rate;
    }
    fromLedger(amount, agentCur, treasuryCur, rate) {
        if (treasuryCur === agentCur)
            return amount;
        if (!rate)
            throw new common_1.BadRequestException('اكتب سعر صرف الدولار');
        return treasuryCur === 'USD' ? amount / rate : amount * rate;
    }
    assertClearanceType(type) {
        if (type !== clearance_repository_1.CLEARANCE_EXPENSE_TYPE && type !== clearance_repository_1.CLEARANCE_PAY_TYPE) {
            throw new common_1.BadRequestException('هذه الحركة ليست من حركات التخليص');
        }
    }
    async requireTreasury(uid) {
        const t = await this.repo.findTreasuryByUid(uid);
        if (!t)
            throw new common_1.NotFoundException('الخزنة غير موجودة');
        return t;
    }
    async requireAgent(uid, allowArchived = false) {
        const agent = await this.repo.findPartyByUid(uid);
        if (!agent)
            throw new common_1.NotFoundException('مكتب التخليص غير موجود');
        if (agent.role !== 'CLEARANCE')
            throw new common_1.BadRequestException(`${agent.name} غير مسجل كمكتب تخليص`);
        if (agent.hidden && !allowArchived)
            throw new common_1.BadRequestException(`المكتب ${agent.name} مؤرشف. استعده أولاً`);
        return agent;
    }
    async resolveCategory(uid) {
        if (!uid)
            return undefined;
        const c = await this.repo.findCategoryByUid(uid);
        if (!c)
            throw new common_1.NotFoundException('بند المصروف غير موجود');
        return c.id;
    }
};
exports.ClearanceService = ClearanceService;
exports.ClearanceService = ClearanceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [clearance_repository_1.ClearanceRepository,
        prisma_service_1.PrismaService])
], ClearanceService);
//# sourceMappingURL=clearance.service.js.map