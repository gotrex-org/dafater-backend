import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateAdjustmentDto, TransferStockDto } from './dto/adjustments.dto';
export declare class AdjustmentsRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto, warehouseId?: string): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        createdAt: Date;
        productId: number;
        qty: number;
        date: Date;
        warehouseId: number;
        note: string | null;
    }>>;
    create(dto: CreateAdjustmentDto): import(".prisma/client").Prisma.Prisma__AdjustmentClient<{
        id: number;
        uid: string;
        createdAt: Date;
        productId: number;
        qty: number;
        date: Date;
        warehouseId: number;
        note: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string): Promise<{
        ok: boolean;
        deleted: number;
    }>;
    transfer(dto: TransferStockDto): Promise<{
        ok: boolean;
        items: number;
        summary: string;
    }>;
}
