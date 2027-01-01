export type VehicleSourceDto = 'OURS' | 'CLIENT_OFFICE';
export declare class ManifestItemDto {
    name: string;
    qty: number;
}
export type ShiftMode = 'AUTO' | 'MANUAL' | 'NONE';
export declare class ManifestCostsDto {
    loadingAmount?: number;
    shiftMode?: ShiftMode;
    shiftCartons?: number;
    shiftPrice?: number;
    shiftLabor?: number;
}
export declare class CreateManifestDto extends ManifestCostsDto {
    no?: string;
    date: string;
    clientName: string;
    invoiceId?: string;
    dealId?: string;
    vehicleNo?: string;
    vehicleLabel?: string;
    trailerNo?: string;
    driverName?: string;
    driverPhone?: string;
    driverNID?: string;
    clearingAgent?: string;
    vehicleSource?: VehicleSourceDto;
    shippingOffice?: string;
    note?: string;
    items: ManifestItemDto[];
}
export declare class UpdateManifestDto extends ManifestCostsDto {
    date?: string;
    clientName?: string;
    invoiceId?: string;
    dealId?: string;
    vehicleNo?: string;
    vehicleLabel?: string;
    trailerNo?: string;
    driverName?: string;
    driverPhone?: string;
    driverNID?: string;
    clearingAgent?: string;
    vehicleSource?: VehicleSourceDto;
    shippingOffice?: string;
    note?: string;
    items?: ManifestItemDto[];
}
export declare class ShippingExpenseDto {
    shipKind: 'LOADING' | 'SHIFTING' | 'EVICTION' | 'OTHER';
    amount: number;
    date: string;
    treasuryId?: string;
    onAccount?: boolean;
    note?: string;
}
export declare class CartonsTopupDto {
    amount: number;
    date: string;
    treasuryId?: string;
    partyId?: string;
    note?: string;
}
export declare class LoadingPaymentDto {
    amount: number;
    date: string;
    treasuryId: string;
    note?: string;
}
