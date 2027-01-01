import { PrismaService } from '../../../prisma/prisma.service';
import { WhatsAppMediaService } from '../receive/whatsapp-media.service';
import type { CreateSenderDto, Status, UpdateSenderDto } from './whatsapp.dto';
type Viewer = {
    intId: number;
    isPrimary: boolean;
};
export declare class WhatsAppInboxService {
    private prisma;
    private media;
    constructor(prisma: PrismaService, media: WhatsAppMediaService);
    private visible;
    setStatus(uid: string, status: Status, user: Viewer): Promise<{
        ok: boolean;
    }>;
    setSection(uid: string, sectionUid: string): Promise<{
        ok: boolean;
    }>;
    file(uid: string, user: Viewer): Promise<{
        data: Buffer<ArrayBufferLike>;
        mime: string | null;
        name: string | null;
    }>;
    retryFile(uid: string, user: Viewer): Promise<{
        ok: boolean;
    }>;
    senders(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        warehouse: {
            uid: string;
            name: string;
        } | null;
        phone: string | null;
        active: boolean;
        sections: {
            uid: string;
            name: string;
        }[];
    }[]>;
    createSender(dto: CreateSenderDto): Promise<{
        phone: string | null;
        active: boolean;
        sections: {
            uid: string;
        }[];
    }>;
    updateSender(uid: string, dto: UpdateSenderDto): Promise<{
        phone: string | null;
        active: boolean;
        sections: {
            uid: string;
        }[];
    }>;
    private activeSections;
    private phone;
    private assertFree;
    private adopt;
}
export {};
