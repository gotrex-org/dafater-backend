import { InvoiceKind } from '@prisma/client';
export declare class ReturnItemDto {
    productId: string;
    qty: number;
    price: number;
}
export declare class CreateReturnDto {
    kind: InvoiceKind;
    no?: string;
    date: string;
    partyId: string;
    warehouseId: string;
    invoiceId?: string;
    items: ReturnItemDto[];
    refund?: number;
    treasuryId?: string;
    note?: string;
}
export declare class UpdateReturnDto {
    no?: string;
    date: string;
    partyId: string;
    warehouseId: string;
    invoiceId?: string;
    items: ReturnItemDto[];
    refund?: number;
    treasuryId?: string;
    note?: string;
}
