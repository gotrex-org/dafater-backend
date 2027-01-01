import { BalancesService } from '../balances/balances.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { WarehouseDto } from './dto/warehouses.dto';
import { WarehousesRepository } from './warehouses.repository';
export declare class WarehousesService {
    private repo;
    private balances;
    constructor(repo: WarehousesRepository, balances: BalancesService);
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
    }>>;
    stock(id: string): Promise<{
        productId: string;
        name: string;
        unit: string | null;
        qty: number;
        cost: number;
        value: number;
        purchasePrice: number;
        salePrice: number;
    }[]>;
    create(dto: WarehouseDto): import(".prisma/client").Prisma.Prisma__WarehouseClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(id: string, dto: WarehouseDto): import(".prisma/client").Prisma.Prisma__WarehouseClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string): import(".prisma/client").Prisma.Prisma__WarehouseClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
