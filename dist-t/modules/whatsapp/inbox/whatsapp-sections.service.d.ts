import { PrismaService } from '../../../prisma/prisma.service';
import type { CreateSectionDto, UpdateSectionDto } from './whatsapp.dto';
export declare class WhatsAppSectionsService {
    private prisma;
    constructor(prisma: PrismaService);
    list(owner: boolean): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        party: {
            uid: string;
            name: string;
        } | null;
        warehouse: {
            uid: string;
            name: string;
        } | null;
        active: boolean;
        instructions: string;
    }[]>;
    create(dto: CreateSectionDto): Promise<{
        uid: string;
        name: string;
    }>;
    update(uid: string, dto: UpdateSectionDto): Promise<{
        uid: string;
        name: string;
    }>;
    private check;
}
