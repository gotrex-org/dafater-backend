import { PrismaService } from '../prisma/prisma.service';
type Doc = {
    invoiceId: number | null;
    dealId: number | null;
};
export declare function syncManifestTrips(prisma: PrismaService, manifestId: number, prev?: Doc): Promise<void>;
export declare function syncPairDocs(prisma: PrismaService, manifestId: number, tripId: number): Promise<void>;
export declare function autoPairManifest(prisma: PrismaService, manifestId: number): Promise<void>;
export declare function autoPairTrip(prisma: PrismaService, tripId: number): Promise<void>;
export declare function copyTripToManifest(prisma: PrismaService, tripId: number): Promise<void>;
export declare function copyManifestToTrip(prisma: PrismaService, manifestId: number): Promise<void>;
export declare function syncTripDocToManifest(prisma: PrismaService, tripId: number, prev?: Doc): Promise<void>;
type Snapshot = Doc & {
    clientName: string;
};
export declare function propagateManifestEdit(prisma: PrismaService, manifestId: number, prev: Snapshot): Promise<void>;
export declare function propagateDocParty(prisma: PrismaService, doc: {
    invoiceId?: number;
    dealId?: number;
}, oldPartyId: number, newPartyId: number): Promise<void>;
export {};
