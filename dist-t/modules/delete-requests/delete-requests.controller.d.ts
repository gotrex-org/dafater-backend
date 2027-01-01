import { DeleteRequestsService } from './delete-requests.service';
export declare class DeleteRequestsController {
    private service;
    constructor(service: DeleteRequestsService);
    list(): Promise<{
        id: string;
        path: string;
        entity: string;
        summary: string | null;
        requestedBy: string | null;
        createdAt: Date;
    }[]>;
    approve(uid: string, req: any, body: {
        mode?: 'cascade' | 'archive';
    }): Promise<{
        ok: boolean;
    }>;
    reject(uid: string): Promise<{
        ok: boolean;
    }>;
}
