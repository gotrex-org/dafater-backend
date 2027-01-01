import { EntriesService } from './entries.service';
export declare class EntriesController {
    private service;
    constructor(service: EntriesService);
    view(uid: string, user: any): Promise<{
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
    confirm(uid: string, user: any): Promise<{
        state: "posted";
    }>;
    cancel(uid: string, user: any): Promise<{
        state: "cancelled";
    }>;
}
