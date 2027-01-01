import { Prisma } from '@prisma/client';
type Db = Prisma.TransactionClient;
type Line = {
    productId: number;
    qty: number;
    price: number;
};
export declare function assertInvoiceDependents(db: Db, inv: {
    id: number;
    kind: string;
    partyId: number;
    warehouseId: number;
    effective: boolean;
    items: Line[];
}, next: {
    partyId: number;
    warehouseId: number;
    effective: boolean;
    items: Line[];
} | null): Promise<void>;
export declare function assertDealDependents(db: Db, dealId: number, next: {
    productId: number;
    qty: number;
    buyPrice: number;
}[] | null): Promise<void>;
export {};
