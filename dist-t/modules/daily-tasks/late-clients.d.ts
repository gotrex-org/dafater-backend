export declare const LATE_AFTER_DAYS = 30;
export interface ClientAccount {
    uid: string;
    name: string;
    currency: 'EGP' | 'USD';
    balance: number;
    lastCollection: Date | null;
    firstMovement: Date | null;
}
export declare function lateClients(accounts: ClientAccount[], now?: Date): {
    id: string;
    name: string;
    currency: "EGP" | "USD";
    balance: number;
    lastCollection: Date | null;
    days: number | null;
}[];
