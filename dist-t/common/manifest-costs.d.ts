import { Prisma, PrismaClient } from '@prisma/client';
type Db = PrismaClient | Prisma.TransactionClient;
type Doc = {
    invoiceId?: number | null;
    dealId?: number | null;
};
export declare function docShifting(db: Db, doc: Doc): Promise<{
    qty: number;
    total: number;
}>;
export declare function lastShiftRates(db: Db): Promise<{
    price: number;
    labor: number;
}>;
export declare function autoCartons(charge: {
    qty: number;
    total: number;
}, others: {
    count: number;
    cartons: number;
}, load: number): number;
export declare function shiftPreview(db: Db, doc: Doc, load: number, excludeId?: number): Promise<{
    price: number;
    labor: number;
    usedElsewhere: number;
    cartons: number;
    qty: number;
    total: number;
}>;
export declare function syncManifestCosts(prisma: PrismaClient, manifestId: number, createdById?: number): Promise<void>;
export declare function syncDocCosts(prisma: PrismaClient, doc: Doc, createdById?: number): Promise<void>;
export {};
