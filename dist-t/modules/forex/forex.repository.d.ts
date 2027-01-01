import { PrismaService } from '../../prisma/prisma.service';
import { CreateAgentDto, UpdateAgentDto, EgpInDto, UsdOutDto, SettleDto, UpdateAgentTxDto } from './dto/forex.dto';
export declare class ForexRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAllAgents(): import(".prisma/client").Prisma.PrismaPromise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }[]>;
    findAgentByUid(uid: string): import(".prisma/client").Prisma.Prisma__DollarAgentClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    findAgentTxs(agentId: number): import(".prisma/client").Prisma.PrismaPromise<({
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
    })[]>;
    findAgentTxsByIdSimple(agentId: number): import(".prisma/client").Prisma.PrismaPromise<{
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
    }[]>;
    createAgent(dto: CreateAgentDto): import(".prisma/client").Prisma.Prisma__DollarAgentClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    updateAgent(id: number, dto: UpdateAgentDto): import(".prisma/client").Prisma.Prisma__DollarAgentClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    removeAgent(id: number): import(".prisma/client").Prisma.Prisma__DollarAgentClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    findTreasuryByUid(uid: string): import(".prisma/client").Prisma.Prisma__TreasuryAccountClient<{
        id: number;
        uid: string;
        currency: import(".prisma/client").$Enums.Currency;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    findPartyByUid(uid: string): import(".prisma/client").Prisma.Prisma__PartyClient<{
        id: number;
        name: string;
        currency: import(".prisma/client").$Enums.Currency;
        role: import(".prisma/client").$Enums.PartyRole;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    egpIn(agent: {
        id: number;
        name: string;
    }, treasuryId: number | undefined, dto: EgpInDto): Promise<{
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
    usdOut(agent: {
        id: number;
    }, party: {
        id: number;
        name: string;
    }, dto: UsdOutDto): Promise<{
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
    settle(agent: {
        id: number;
        name: string;
    }, treasuryId: number | undefined, dto: SettleDto): Promise<{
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
    findAgentTxByUid(uid: string): import(".prisma/client").Prisma.Prisma__DollarAgentTxClient<{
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
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    updateAgentTx(id: number, dto: UpdateAgentTxDto, treasuryId: number | null | undefined, partyId: number | undefined): Promise<{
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
    deleteAgentTx(id: number): Promise<void>;
}
