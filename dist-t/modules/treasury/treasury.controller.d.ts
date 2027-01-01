import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { TreasuryDto } from './dto/treasury.dto';
import { TreasuryService } from './treasury.service';
export declare class TreasuryController {
    private service;
    constructor(service: TreasuryService);
    findAll(q: PaginationQueryDto, user: any): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }>>;
    names(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        currency: import(".prisma/client").$Enums.Currency;
    }[]>;
    movements(q: PaginationQueryDto, user: any): Promise<import("../../common/pagination").Paginated<any>>;
    expenses(): Promise<{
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
    remove(id: string, cascade?: string): Promise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }>;
}
