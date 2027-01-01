import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { AuditRepository } from './audit.repository';
export declare class AuditService {
    private repo;
    private prisma;
    constructor(repo: AuditRepository, prisma: PrismaService);
    findAll(q: PaginationQueryDto, user?: string, action?: string, review?: string): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        createdAt: Date;
        summary: string | null;
        userName: string;
        action: string;
        entity: string;
        entityUid: string | null;
        diff: import("@prisma/client/runtime/library").JsonValue | null;
        snapshot: import("@prisma/client/runtime/library").JsonValue | null;
        reviewStatus: string | null;
        reviewedBy: string | null;
        reviewedAt: Date | null;
    }>>;
    review(auditUid: string, status: 'APPROVED' | 'REJECTED', reviewedBy: string): Promise<{
        ok: boolean;
        reverted: boolean;
    }>;
    private revertUpdate;
    findTrash(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        createdAt: Date;
        summary: string | null;
        userName: string;
        action: string;
        entity: string;
        entityUid: string | null;
        diff: import("@prisma/client/runtime/library").JsonValue | null;
        snapshot: import("@prisma/client/runtime/library").JsonValue | null;
        reviewStatus: string | null;
        reviewedBy: string | null;
        reviewedAt: Date | null;
    }>>;
    undo(auditUid: string): Promise<{
        ok: boolean;
    }>;
    private deleteEntityByUid;
    private restoreEntity;
    private restoreInvoice;
    private restoreDeal;
    private restoreTransaction;
    private restoreManifest;
    private restoreDriverTrip;
    private restoreParty;
    private restoreProduct;
    private restoreExpenseCategory;
    private restoreAdjustment;
    private restoreTreasury;
    private restoreDriver;
    private restoreWarehouse;
    private restoreLoan;
    private restoreOrder;
    private restoreRequest;
    private restoreDollarAgent;
    private txnData;
}
