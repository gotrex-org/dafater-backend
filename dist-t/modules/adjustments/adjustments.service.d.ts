import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateAdjustmentDto, TransferStockDto } from './dto/adjustments.dto';
import { AdjustmentsRepository } from './adjustments.repository';
export declare class AdjustmentsService {
    private repo;
    constructor(repo: AdjustmentsRepository);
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
    transfer(dto: TransferStockDto): Promise<{
        ok: boolean;
        items: number;
        summary: string;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
        deleted: number;
    }>;
}
