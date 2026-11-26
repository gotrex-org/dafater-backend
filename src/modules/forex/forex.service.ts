import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateAgentDto, UpdateAgentDto, EgpInDto, UsdOutDto, SettleDto, UpdateAgentTxDto } from './dto/forex.dto';
import { ForexRepository } from './forex.repository';

@Injectable()
export class ForexService {
  constructor(private repo: ForexRepository) {}

  async findAll() {
    const agents = await this.repo.findAllAgents();
    return Promise.all(agents.map(async (a) => {
      const txs = await this.repo.findAgentTxsByIdSimple(a.id);
      const { egpIn, egpOut, balance } = this.calcBalance(txs);
      return { ...a, egpIn, egpOut, balance };
    }));
  }

  async findOne(uid: string) {
    const agent = await this.repo.findAgentByUid(uid);
    if (!agent) throw new NotFoundException('الوكيل غير موجود');
    const txs = await this.repo.findAgentTxs(agent.id);
    const { egpIn, egpOut, balance } = this.calcBalance(txs);
    return { ...agent, egpIn, egpOut, balance, txs };
  }

  create(dto: CreateAgentDto) { return this.repo.createAgent(dto); }

  async update(uid: string, dto: UpdateAgentDto) {
    const agent = await this.repo.findAgentByUid(uid);
    if (!agent) throw new NotFoundException();
    return this.repo.updateAgent(agent.id, dto);
  }

  async remove(uid: string) {
    const agent = await this.repo.findAgentByUid(uid);
    if (!agent) throw new NotFoundException();
    return this.repo.removeAgent(agent.id);
  }

  // الجنيه اللي بيروح للوكيل أو يرجع منه لازم يخرج من خزنة بالجنيه أو يدخلها —
  // من غير خزنة رصيد الوكيل بيتغيّر من غير حركة مقابلة، والمركز يطلع غلط.
  private async egpTreasury(uid?: string | null) {
    if (!uid) throw new BadRequestException('اختر الخزنة');
    const t = await this.repo.findTreasuryByUid(uid);
    if (!t) throw new NotFoundException('الخزنة غير موجودة');
    if (t.currency !== 'EGP') throw new BadRequestException('حركة الوكيل بالجنيه، فالخزنة لازم تكون بالجنيه');
    return t;
  }

  // الدولار من الوكيل لمورد حسابه بالدولار بس — على حساب بالجنيه كان بيتسجّل رقم الدولار
  // كأنه جنيه.
  private async usdParty(uid: string) {
    const p = await this.repo.findPartyByUid(uid);
    if (!p) throw new NotFoundException('المورد غير موجود');
    if (p.currency !== 'USD') throw new BadRequestException(`حساب «${p.name}» بالجنيه. التوريد من الوكيل لحساب بالدولار فقط`);
    return p;
  }

  async egpIn(agentUid: string, dto: EgpInDto) {
    const agent = await this.repo.findAgentByUid(agentUid);
    if (!agent) throw new NotFoundException();
    const treasury = await this.egpTreasury(dto.treasuryId);
    return this.repo.egpIn(agent, treasury.id, dto);
  }

  async usdOut(agentUid: string, dto: UsdOutDto) {
    const agent = await this.repo.findAgentByUid(agentUid);
    if (!agent) throw new NotFoundException();
    const party = await this.usdParty(dto.partyId);
    return this.repo.usdOut(agent, party, dto);
  }

  async settle(agentUid: string, dto: SettleDto) {
    const agent = await this.repo.findAgentByUid(agentUid);
    if (!agent) throw new NotFoundException();
    const treasury = await this.egpTreasury(dto.treasuryId);
    return this.repo.settle(agent, treasury.id, dto);
  }

  async updateTx(txUid: string, dto: UpdateAgentTxDto) {
    const agentTx = await this.repo.findAgentTxByUid(txUid);
    if (!agentTx) throw new NotFoundException('الحركة غير موجودة');
    let treasuryId: number | null | undefined;
    if (agentTx.type !== 'USD_OUT') {
      // حركة قديمة بدون خزنة: التعديل لازم يحدّد خزنة، ومايتشالش الخزنة من حركة عليها خزنة.
      if (dto.treasuryId !== undefined || !agentTx.treasuryId) {
        treasuryId = (await this.egpTreasury(dto.treasuryId)).id;
      }
    }
    let partyId: number | undefined;
    if (agentTx.type === 'USD_OUT' && dto.partyId) {
      partyId = (await this.usdParty(dto.partyId)).id;
    }
    return this.repo.updateAgentTx(agentTx.id, dto, treasuryId, partyId);
  }

  async deleteTx(txUid: string) {
    const agentTx = await this.repo.findAgentTxByUid(txUid);
    if (!agentTx) throw new NotFoundException();
    return this.repo.deleteAgentTx(agentTx.id);
  }

  private calcBalance(txs: { type: string; egpAmount: number; usdAmount: number; exchangeRate: number }[]) {
    const egpIn = txs.filter((t) => t.type === 'EGP_IN').reduce((s, t) => s + t.egpAmount, 0);
    const egpOut = txs.filter((t) => t.type === 'USD_OUT').reduce((s, t) => s + t.usdAmount * t.exchangeRate, 0);
    // SETTLE: positive = they paid us (reduces balance); negative = we paid them (increases balance)
    const settled = txs.filter((t) => t.type === 'SETTLE').reduce((s, t) => s + t.egpAmount, 0);
    return { egpIn, egpOut, settled, balance: egpIn - egpOut - settled };
  }
}
