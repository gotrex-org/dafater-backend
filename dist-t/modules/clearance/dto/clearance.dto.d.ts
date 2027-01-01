export declare class AddClearanceExpenseDto {
    manifestId: string;
    agentId?: string;
    supplierId?: string;
    date: string;
    amount: number;
    categoryId?: string;
    note?: string;
}
export declare class PayClearanceAgentDto {
    agentId: string;
    date: string;
    amount: number;
    treasuryId: string;
    rate?: number;
    note?: string;
}
export declare class ClearanceQueryDto {
    agentId?: string;
    archived?: string;
    from?: string;
    to?: string;
}
export declare class ClearanceAgentDto {
    name: string;
    phone?: string;
    note?: string;
    supplierId?: string;
}
export declare class UpdateClearanceAgentDto {
    name?: string;
    phone?: string;
    note?: string;
    supplierId?: string;
}
export declare class AddCashClearanceDto extends AddClearanceExpenseDto {
    treasuryId: string;
    rate?: number;
}
export declare class UpdateClearanceMovementDto {
    date?: string;
    amount?: number;
    agentId?: string;
    supplierId?: string;
    manifestId?: string;
    treasuryId?: string;
    rate?: number;
    categoryId?: string;
    note?: string;
}
export declare class ClearanceAgentsQueryDto {
    archived?: string;
}
export declare class ArchiveClearanceAgentDto {
    archived: boolean;
}
