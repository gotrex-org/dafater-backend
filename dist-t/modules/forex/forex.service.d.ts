import { CreateAgentDto, UpdateAgentDto, EgpInDto, UsdOutDto, SettleDto, UpdateAgentTxDto } from './dto/forex.dto';
import { ForexRepository } from './forex.repository';
export declare class ForexService {
    private repo;
    constructor(repo: ForexRepository);
    findAll(): Promise<{
        egpIn: number;
        egpOut: number;
        balance: number;
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }[]>;
    findOne(uid: string): Promise<{
        egpIn: number;
        egpOut: number;
        balance: number;
        txs: ({
            party: {
                uid: string;
                name: string;
            } | null;
            treasury: {
                uid: string;
                name: string;
            } | null;
        } & {
            id: number;
            uid: string;
            createdAt: Date;
            type: string;
            date: Date;
            partyId: number | null;
            exchangeRate: number;
            treasuryId: number | null;
            note: string | null;
            agentId: number;
            egpAmount: number;
            usdAmount: number;
            txId: number | null;
        })[];
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }>;
    create(dto: CreateAgentDto): import(".prisma/client").Prisma.Prisma__DollarAgentClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(uid: string, dto: UpdateAgentDto): Promise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }>;
    remove(uid: string): Promise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }>;
    private egpTreasury;
    private usdParty;
    egpIn(agentUid: string, dto: EgpInDto): Promise<{
        party: {
            uid: string;
            name: string;
        } | null;
        treasury: {
            uid: string;
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        date: Date;
        partyId: number | null;
        exchangeRate: number;
        treasuryId: number | null;
        note: string | null;
        agentId: number;
        egpAmount: number;
        usdAmount: number;
        txId: number | null;
    }>;
    usdOut(agentUid: string, dto: UsdOutDto): Promise<{
        party: {
            uid: string;
            name: string;
        } | null;
        treasury: {
            uid: string;
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        date: Date;
        partyId: number | null;
        exchangeRate: number;
        treasuryId: number | null;
        note: string | null;
        agentId: number;
        egpAmount: number;
        usdAmount: number;
        txId: number | null;
    }>;
    settle(agentUid: string, dto: SettleDto): Promise<{
        party: {
            uid: string;
            name: string;
        } | null;
        treasury: {
            uid: string;
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        date: Date;
        partyId: number | null;
        exchangeRate: number;
        treasuryId: number | null;
        note: string | null;
        agentId: number;
        egpAmount: number;
        usdAmount: number;
        txId: number | null;
    }>;
    updateTx(txUid: string, dto: UpdateAgentTxDto): Promise<{
        party: {
            uid: string;
            name: string;
        } | null;
        treasury: {
            uid: string;
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        date: Date;
        partyId: number | null;
        exchangeRate: number;
        treasuryId: number | null;
        note: string | null;
        agentId: number;
        egpAmount: number;
        usdAmount: number;
        txId: number | null;
    }>;
    deleteTx(txUid: string): Promise<void>;
    private calcBalance;
}
