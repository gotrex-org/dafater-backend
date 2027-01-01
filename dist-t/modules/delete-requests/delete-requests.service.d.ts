import { PrismaService } from '../../prisma/prisma.service';
export declare class DeleteRequestsService {
    private prisma;
    constructor(prisma: PrismaService);
    request(url: string, userId?: number): Promise<{
        deleteRequested: boolean;
        message: string;
    }>;
    list(): Promise<{
        id: string;
        path: string;
        entity: string;
        summary: string | null;
        requestedBy: string | null;
        createdAt: Date;
    }[]>;
    approve(uid: string, auth: string | undefined, mode?: 'cascade' | 'archive'): Promise<{
        ok: boolean;
    }>;
    reject(uid: string): Promise<{
        ok: boolean;
    }>;
    private find;
}
