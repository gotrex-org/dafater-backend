import { PrismaService } from '../../prisma/prisma.service';
export declare class DashboardRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAllParties(): import(".prisma/client").Prisma.PrismaPromise<{
        id: number;
        uid: string;
        name: string;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
        type: import(".prisma/client").$Enums.PartyType | null;
        currency: import(".prisma/client").$Enums.Currency;
        note: string | null;
        linkedPartyId: number | null;
        role: import(".prisma/client").$Enums.PartyRole;
        phone: string | null;
        opening: number;
        isDirectSale: boolean;
        clearanceSupplierId: number | null;
    }[]>;
    findAllWarehouses(): import(".prisma/client").Prisma.PrismaPromise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
    }[]>;
    countProducts(): import(".prisma/client").Prisma.PrismaPromise<number>;
    countInvoices(): import(".prisma/client").Prisma.PrismaPromise<number>;
}
