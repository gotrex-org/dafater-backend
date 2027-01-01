import { InvoiceChargeDto } from '../../invoices/dto/invoices.dto';
export declare class DealItemDto {
    productId: string;
    qty: number;
    price: number;
    buyPrice?: number;
    freight?: number;
    freightTreasuryId?: string;
    freightNote?: string;
    tea?: number;
    teaTreasuryId?: string;
    teaNote?: string;
    commissionQty?: number;
    commissionPrice?: number;
    commissionPartyId?: string;
}
export declare class CreateDealDto {
    no?: string;
    date: string;
    clientId: string;
    supplierId: string;
    items: DealItemDto[];
    charges?: InvoiceChargeDto[];
    paidIn?: number;
    paidOut?: number;
    treasuryId?: string;
    note?: string;
    exchangeRate?: number;
    commissionAmount?: number;
    commissionPartyId?: string;
    nawlon?: number;
}
export declare class DealCommissionDto {
    commissionAmount?: number;
    commissionPartyId?: string;
}
