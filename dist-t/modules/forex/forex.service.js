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
exports.ForexService = void 0;
const common_1 = require("@nestjs/common");
const forex_repository_1 = require("./forex.repository");
let ForexService = class ForexService {
    constructor(repo) {
        this.repo = repo;
    }
    async findAll() {
        const agents = await this.repo.findAllAgents();
        return Promise.all(agents.map(async (a) => {
            const txs = await this.repo.findAgentTxsByIdSimple(a.id);
            const { egpIn, egpOut, balance } = this.calcBalance(txs);
            return { ...a, egpIn, egpOut, balance };
        }));
    }
    async findOne(uid) {
        const agent = await this.repo.findAgentByUid(uid);
        if (!agent)
            throw new common_1.NotFoundException('الوكيل غير موجود');
        const txs = await this.repo.findAgentTxs(agent.id);
        const { egpIn, egpOut, balance } = this.calcBalance(txs);
        return { ...agent, egpIn, egpOut, balance, txs };
    }
    create(dto) { return this.repo.createAgent(dto); }
    async update(uid, dto) {
        const agent = await this.repo.findAgentByUid(uid);
        if (!agent)
            throw new common_1.NotFoundException();
        return this.repo.updateAgent(agent.id, dto);
    }
    async remove(uid) {
        const agent = await this.repo.findAgentByUid(uid);
        if (!agent)
            throw new common_1.NotFoundException();
        return this.repo.removeAgent(agent.id);
    }
    async egpTreasury(uid) {
        if (!uid)
            throw new common_1.BadRequestException('اختر الخزنة');
        const t = await this.repo.findTreasuryByUid(uid);
        if (!t)
            throw new common_1.NotFoundException('الخزنة غير موجودة');
        if (t.currency !== 'EGP')
            throw new common_1.BadRequestException('حركة الوكيل بالجنيه، فالخزنة لازم تكون بالجنيه');
        return t;
    }
    async usdParty(uid) {
        const p = await this.repo.findPartyByUid(uid);
        if (!p)
            throw new common_1.NotFoundException('المورد غير موجود');
        if (p.currency !== 'USD')
            throw new common_1.BadRequestException(`حساب «${p.name}» بالجنيه. التوريد من الوكيل لحساب بالدولار فقط`);
        return p;
    }
    async egpIn(agentUid, dto) {
        const agent = await this.repo.findAgentByUid(agentUid);
        if (!agent)
            throw new common_1.NotFoundException();
        const treasury = await this.egpTreasury(dto.treasuryId);
        return this.repo.egpIn(agent, treasury.id, dto);
    }
    async usdOut(agentUid, dto) {
        const agent = await this.repo.findAgentByUid(agentUid);
        if (!agent)
            throw new common_1.NotFoundException();
        const party = await this.usdParty(dto.partyId);
        return this.repo.usdOut(agent, party, dto);
    }
    async settle(agentUid, dto) {
        const agent = await this.repo.findAgentByUid(agentUid);
        if (!agent)
            throw new common_1.NotFoundException();
        const treasury = await this.egpTreasury(dto.treasuryId);
        return this.repo.settle(agent, treasury.id, dto);
    }
    async updateTx(txUid, dto) {
        const agentTx = await this.repo.findAgentTxByUid(txUid);
        if (!agentTx)
            throw new common_1.NotFoundException('الحركة غير موجودة');
        let treasuryId;
        if (agentTx.type !== 'USD_OUT') {
            if (dto.treasuryId !== undefined || !agentTx.treasuryId) {
                treasuryId = (await this.egpTreasury(dto.treasuryId)).id;
            }
        }
        let partyId;
        if (agentTx.type === 'USD_OUT' && dto.partyId) {
            partyId = (await this.usdParty(dto.partyId)).id;
        }
        return this.repo.updateAgentTx(agentTx.id, dto, treasuryId, partyId);
    }
    async deleteTx(txUid) {
        const agentTx = await this.repo.findAgentTxByUid(txUid);
        if (!agentTx)
            throw new common_1.NotFoundException();
        return this.repo.deleteAgentTx(agentTx.id);
    }
    calcBalance(txs) {
        const egpIn = txs.filter((t) => t.type === 'EGP_IN').reduce((s, t) => s + t.egpAmount, 0);
        const egpOut = txs.filter((t) => t.type === 'USD_OUT').reduce((s, t) => s + t.usdAmount * t.exchangeRate, 0);
        const settled = txs.filter((t) => t.type === 'SETTLE').reduce((s, t) => s + t.egpAmount, 0);
        return { egpIn, egpOut, settled, balance: egpIn - egpOut - settled };
    }
};
exports.ForexService = ForexService;
exports.ForexService = ForexService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [forex_repository_1.ForexRepository])
], ForexService);
//# sourceMappingURL=forex.service.js.map