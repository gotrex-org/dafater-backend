import { AuditService } from './audit.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { AuthUser } from '../../common/decorators/current-user.decorator';
export declare class AuditController {
    private service;
    constructor(service: AuditService);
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
    approve(id: string, user: AuthUser): Promise<{
        ok: boolean;
        reverted: boolean;
    }>;
    reject(id: string, user: AuthUser): Promise<{
        ok: boolean;
        reverted: boolean;
    }>;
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
    undo(id: string): Promise<{
        ok: boolean;
    }>;
}
