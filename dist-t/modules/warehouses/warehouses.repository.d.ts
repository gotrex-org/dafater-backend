import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { WarehouseDto } from './dto/warehouses.dto';
export declare class WarehousesRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
    }>>;
    findByUid(uid: string): import(".prisma/client").Prisma.Prisma__WarehouseClient<{
        id: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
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
