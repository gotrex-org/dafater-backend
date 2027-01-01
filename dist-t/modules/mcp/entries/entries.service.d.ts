import type { SessionUser } from '../../../auth/auth-user';
import { PrismaService } from '../../../prisma/prisma.service';
import { PostEntryDto } from '../../transactions/dto/transactions.dto';
import { TransactionsService } from '../../transactions/transactions.service';
import { HiddenParties } from '../tools/hidden-parties';
export declare class EntriesService {
    private prisma;
    private transactions;
    private hidden;
    private readonly log;
    constructor(prisma: PrismaService, transactions: TransactionsService, hidden: HiddenParties);
    prepare(dto: PostEntryDto, user: SessionUser): Promise<{
        summary: {
            title: string;
            direction: string;
            amount: number;
            currency: import(".prisma/client").$Enums.Currency;
            exchange: {
                rate: number;
                amount: number;
                currency: string;
            } | null;
            date: string;
            target: string | null;
            account: string | null;
            treasury: string | null;
            toTreasury: string | null;
            warehouse: string | null;
            category: string | null;
            note: string | null;
        };
        note?: string | undefined;
        status: string;
        entryId: string;
        confirmUrl: string;
    }>;
    view(uid: string, user: SessionUser): Promise<{
        title: string;
        direction: string;
        amount: number;
        currency: import(".prisma/client").$Enums.Currency;
        exchange: {
            rate: number;
            amount: number;
            currency: string;
        } | null;
        date: string;
        target: string | null;
        account: string | null;
        treasury: string | null;
        toTreasury: string | null;
        warehouse: string | null;
        category: string | null;
        note: string | null;
        id: string;
        state: import("./entry-rules").EntryState;
        expiresAt: Date;
        createdAt: Date;
    }>;
    cancel(uid: string, user: SessionUser): Promise<{
        state: "cancelled";
    }>;
    confirm(uid: string, user: SessionUser): Promise<{
        state: "posted";
    }>;
    private own;
    private closed;
    private check;
    private refs;
    private describe;
}
