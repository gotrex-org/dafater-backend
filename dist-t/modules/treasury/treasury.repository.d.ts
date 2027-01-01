import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { TreasuryDto } from './dto/treasury.dto';
export declare class TreasuryRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto, allowedUids?: string[]): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }>>;
    findByUid(uid: string): import(".prisma/client").Prisma.Prisma__TreasuryAccountClient<{
        id: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    allNames(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        currency: import(".prisma/client").$Enums.Currency;
    }[]>;
    movements(q: PaginationQueryDto, allowedUids?: string[]): Promise<import("../../common/pagination").Paginated<any>>;
    private applyFilters;
    private accountMovements;
    expensesByCategory(): Promise<{
        categoryId: string | null;
        category: string;
        total: number;
    }[]>;
    create(dto: TreasuryDto): import(".prisma/client").Prisma.Prisma__TreasuryAccountClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(id: string, dto: TreasuryDto): Promise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }>;
    countRelatedTransactions(id: number): import(".prisma/client").Prisma.PrismaPromise<number>;
    removeCascade(id: number): import(".prisma/client").Prisma.Prisma__TreasuryAccountClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
