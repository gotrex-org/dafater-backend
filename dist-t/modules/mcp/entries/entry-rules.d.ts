import { EntryType, PostEntryDto } from '../../transactions/dto/transactions.dto';
export declare const CASH_TARGETS: readonly ["client", "supplier", "warehouse", "external", "settlement", "custody"];
export type PreparedTarget = (typeof CASH_TARGETS)[number];
export declare function roleFor(dto: PostEntryDto): 'CLIENT' | 'SUPPLIER' | 'PERSON' | null;
export declare const PERM: Partial<Record<EntryType, string>>;
export declare function mayPost(type: EntryType, user: {
    admin: boolean;
    views: string[];
}): boolean;
export declare function entryHash(dto: PostEntryDto): string;
export type EntryState = 'pending' | 'posting' | 'posted' | 'cancelled' | 'expired';
export declare function stateOf(e: {
    status: string;
    expiresAt: Date;
}, now?: Date): EntryState;
