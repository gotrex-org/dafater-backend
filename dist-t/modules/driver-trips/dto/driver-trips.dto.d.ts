export declare class CreateDriverTripDto {
    manifestId?: string;
    partyId?: string;
    driverName: string;
    vehicleNo?: string;
    vehicleLabel?: string;
    trailerNo?: string;
    clientName?: string;
    departureDate: string;
    agreedFreight: number;
    note?: string;
    initialPaid?: number;
    initialPaidNote?: string;
    teaMoney?: number;
    teaTreasuryId?: string;
    initialPaidTreasuryId?: string;
}
export declare class UpdateDriverTripDto {
    manifestId?: string;
    partyId?: string;
    driverName?: string;
    vehicleNo?: string;
    vehicleLabel?: string;
    trailerNo?: string;
    clientName?: string;
    departureDate?: string;
    agreedFreight?: number;
    note?: string;
}
export declare class AddPaymentDto {
    date: string;
    amount: number;
    note?: string;
    paymentType?: string;
    treasuryId?: string;
    supplierId?: string;
    weightDiffAmount?: number;
}
export declare class SetArrivalDto {
    arrivalDate: string;
    weightDiffAmount?: number;
}
export declare class PatchWeightDiffDto {
    amount: number;
}
export declare class LinkInvoiceDto {
    invoiceId?: string;
    dealId?: string;
}
