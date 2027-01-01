import { Prisma, PrismaClient } from '@prisma/client';
type Db = PrismaClient | Prisma.TransactionClient;
export type DocRef = {
    invoiceId?: number | null;
    dealId?: number | null;
};
export declare const HOLDERS: {
    readonly manifests: {
        readonly select: {
            readonly id: true;
            readonly no: true;
            readonly vehicleSource: true;
            readonly _count: {
                readonly select: {
                    readonly driverTrips: true;
                };
            };
        };
        readonly orderBy: {
            readonly id: "asc";
        };
    };
    readonly driverTrip: {
        readonly select: {
            readonly id: true;
            readonly driverName: true;
            readonly manifestId: true;
            readonly manifest: {
                readonly select: {
                    readonly no: true;
                };
            };
        };
    };
};
export type Holders = {
    manifests: {
        id: number;
        no: string;
        vehicleSource: string;
        _count: {
            driverTrips: number;
        };
    }[];
    driverTrip: {
        id: number;
        driverName: string;
        manifestId: number | null;
        manifest: {
            no: string;
        } | null;
    } | null;
};
export declare function takenForManifest(h: Holders, me: {
    id: number | null;
    ours: boolean;
    hasTrip: boolean;
}): string | null;
export declare function takenForTrip(h: Holders, me: {
    id: number;
    manifestId: number | null;
}): string | null;
export declare function docHolders(db: Db, doc: DocRef): Promise<Holders | null>;
export declare const sameDoc: (a: DocRef, b: DocRef) => boolean;
export declare const hasDoc: (d: DocRef) => boolean;
export {};
