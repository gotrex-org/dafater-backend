export declare class ContractorDto {
    name: string;
    phone?: string;
    note?: string;
}
export declare class UpdateContractorDto {
    name?: string;
    phone?: string;
    note?: string;
}
export declare class ContractorLoadDto {
    invoiceId: string;
    productId: string;
    qty: number;
}
export declare class ContractorTripDto {
    date: string;
    name: string;
    amount?: number;
    loads: ContractorLoadDto[];
    note?: string;
}
export declare class UpdateContractorTripDto {
    date?: string;
    name?: string;
    amount?: number;
    loads?: ContractorLoadDto[];
    note?: string;
}
export declare class PayContractorDto {
    date: string;
    amount: number;
    treasuryId: string;
    note?: string;
}
export declare class ContractorStatementQueryDto {
    from?: string;
    to?: string;
}
export declare class LoadableQueryDto {
    search?: string;
    excludeTrip?: string;
    from?: string;
    to?: string;
}
