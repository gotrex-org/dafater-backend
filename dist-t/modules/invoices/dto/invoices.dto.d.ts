import { InvoiceKind } from '@prisma/client';
export declare class InvoiceItemDto {
    productId: string;
    qty: number;
    price: number;
    freight?: number;
    freightTreasuryId?: string;
    freightNote?: string;
    freightContractorId?: string;
    freightPaid?: number;
    tea?: number;
    teaTreasuryId?: string;
    teaNote?: string;
    commissionQty?: number;
    commissionPrice?: number;
    commissionPartyId?: string;
}
export declare class InvoiceChargeDto {
    chargeTypeId: string;
    qty?: number;
    price: number;
    note?: string;
    manifestId?: string;
}
export declare class CreateInvoiceDto {
    kind: InvoiceKind;
    no?: string;
    date: string;
    partyId: string;
    warehouseId: string;
    items: InvoiceItemDto[];
    charges?: InvoiceChargeDto[];
    paid?: number;
    discount?: number;
    fake?: boolean;
    pending?: boolean;
    treasuryId?: string;
    note?: string;
    exchangeRate?: number;
    commissionAmount?: number;
    commissionPartyId?: string;
}
export declare class UpdateInvoiceDto {
    date: string;
    partyId: string;
    warehouseId: string;
    items: InvoiceItemDto[];
    charges?: InvoiceChargeDto[];
    paid?: number;
    discount?: number;
    fake?: boolean;
    pending?: boolean;
    treasuryId?: string;
    note?: string;
    exchangeRate?: number;
    commissionAmount?: number;
    commissionPartyId?: string;
}
export declare class CommissionDto {
    commissionAmount?: number;
    commissionPartyId?: string;
}
export declare class ManifestTabClosedDto {
    closed: boolean;
}
export declare class InvoiceArchivedDto {
    archived: boolean;
}
