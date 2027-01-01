export declare class CreateAgentDto {
    name: string;
    phone?: string;
    note?: string;
}
export declare class UpdateAgentDto {
    name?: string;
    phone?: string;
    note?: string;
}
export declare class EgpInDto {
    date: string;
    egpAmount: number;
    treasuryId?: string;
    note?: string;
}
export declare class UsdOutDto {
    date: string;
    usdAmount: number;
    exchangeRate: number;
    partyId: string;
    note?: string;
}
export declare class SettleDto {
    date: string;
    egpAmount: number;
    direction: 'in' | 'out';
    treasuryId?: string;
    note?: string;
}
export declare class UpdateAgentTxDto {
    date?: string;
    egpAmount?: number;
    direction?: 'in' | 'out';
    treasuryId?: string;
    usdAmount?: number;
    exchangeRate?: number;
    partyId?: string;
    note?: string;
}
