export declare class CreateLoanDto {
    date: string;
    partyId?: string;
    borrowerName?: string;
    productId: string;
    warehouseId: string;
    qty: number;
    note?: string;
}
export declare class ReturnLoanDto {
    returnDate: string;
    returnType: string;
    returnedQty: number;
    pricePerUnit?: number;
    treasuryId?: string;
    debtPartyId?: string;
    returnNote?: string;
}
