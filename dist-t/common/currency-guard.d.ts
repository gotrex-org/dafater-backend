type Cur = string | null | undefined;
export declare function assertCashCurrency(partyCurrency: Cur, treasuryCurrency: Cur, hasRate?: boolean): void;
export declare function assertCashTreasury(amount: number | null | undefined, treasury: unknown, message?: string): void;
export declare function assertLineCashTreasury(items: {
    freight: number;
    tea: number;
    freightTreasuryId: number | null;
    teaTreasuryId: number | null;
    freightContractorId?: number | null;
    freightPaid?: number;
}[], docTreasury: unknown): void;
export {};
