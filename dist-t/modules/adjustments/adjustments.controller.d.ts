import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateAdjustmentDto, TransferStockDto } from './dto/adjustments.dto';
import { AdjustmentsService } from './adjustments.service';
export declare class AdjustmentsController {
    private service;
    constructor(service: AdjustmentsService);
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
    transfer(dto: TransferStockDto): Promise<{
        ok: boolean;
        items: number;
        summary: string;
    }>;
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
}
