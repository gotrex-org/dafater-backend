export declare class PartnerUpsertDto {
    name?: string;
    shareBasis?: 'CAPITAL' | 'FIXED';
    shippingEnabled?: boolean;
    capital?: number;
    cartonExpense?: number;
    supplierIds?: string[];
    userId?: string | null;
    active?: boolean;
    note?: string;
}
export declare class CapitalMovementDto {
    date: string;
    amount: number;
    note?: string;
    treasuryId?: string;
    settle?: boolean;
}
export declare class ItemRefDto {
    invoiceId: string;
    productId: string;
    kind?: 'invoice' | 'deal';
    qty?: number;
}
export declare class ItemQtyDto {
    qty?: number | null;
}
export declare class SelectItemsDto {
    items: ItemRefDto[];
}
export declare class FixedRateDto {
    rate?: number;
    percent?: number;
}
export declare class PostedItemDto extends FixedRateDto {
    qty?: number | null;
}
export declare class PartnerPaymentDto {
    date: string;
    amount: number;
    note?: string;
    treasuryId?: string;
}
export declare class CreatePartnerDto extends PartnerUpsertDto {
    name: string;
}
export declare class PriceListItemDto {
    productId: string;
    price: number;
}
export declare class CreatePriceListDto {
    supplierId?: string;
    weekStart: string;
    weekEnd: string;
    note?: string;
    items: PriceListItemDto[];
}
export declare class UpdatePriceListDto {
    weekStart?: string;
    weekEnd?: string;
    note?: string;
    items?: PriceListItemDto[];
    removeProductIds?: string[];
}
export declare class SelectInvoicesDto {
    invoiceIds: string[];
}
export declare class UpdatePartnerVehicleDto {
    cartons?: number | null;
    note?: string;
}
export declare class SetItemWeekDto {
    productId: string;
    priceListId?: string | null;
}
export declare class PostItemsDto {
    date?: string;
    note?: string;
}
export declare class SelectManifestsDto {
    manifestIds: string[];
}
export declare class ShippingAmountDto {
    amount: number;
}
