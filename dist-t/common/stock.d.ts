import { InvoiceKind, Prisma } from '@prisma/client';
type Db = Prisma.TransactionClient;
export declare function computeStock(db: Db, productId: number, warehouseId?: number, excludeInvoiceId?: number): Promise<number>;
export declare function assertSaleStock(db: Db, args: {
    kind: InvoiceKind;
    warehouseId: number;
    items: {
        productId: string;
        qty: number;
    }[];
    invoiceId?: number;
    previous?: {
        warehouseId: number;
        items: {
            productId: number;
            qty: number;
        }[];
        effective: boolean;
    };
}): Promise<void>;
export {};
