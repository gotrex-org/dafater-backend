import { BalancesService } from '../balances/balances.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { TreasuryDto } from './dto/treasury.dto';
import { TreasuryRepository } from './treasury.repository';
export declare class TreasuryService {
    private repo;
    private balances;
    constructor(repo: TreasuryRepository, balances: BalancesService);
    findAll(q: PaginationQueryDto, user?: any): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }>>;
    movements(q: PaginationQueryDto, user?: any): Promise<import("../../common/pagination").Paginated<any>>;
    allNames(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        currency: import(".prisma/client").$Enums.Currency;
    }[]>;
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
    remove(id: string, cascade: boolean): Promise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }>;
}
