import type { Response } from 'express';
import { CreateSectionDto, CreateSenderDto, MessagesQueryDto, SetSectionDto, SetStatusDto, UpdateSectionDto, UpdateSenderDto } from './whatsapp.dto';
import { WhatsAppInboxService } from './whatsapp-inbox.service';
import { WhatsAppReaderService } from './whatsapp-reader.service';
import { WhatsAppSectionsService } from './whatsapp-sections.service';
export declare class WhatsAppInboxController {
    private reader;
    private inbox;
    private sections;
    constructor(reader: WhatsAppReaderService, inbox: WhatsAppInboxService, sections: WhatsAppSectionsService);
    status(): {
        configured: boolean;
    };
    counts(user: any): Promise<{
        new: number;
        unsorted: number;
        sections: {
            [k: string]: number;
        };
        blocked: number;
    }>;
    messages(q: MessagesQueryDto, user: any): Promise<{
        hasMore: boolean;
        data: {
            isReply: boolean;
            replyTo: {
                senderName: string | null;
                type: string;
                text: string | null;
            } | null;
            changedLater: string | null;
            uid: string;
            type: string;
            status: import(".prisma/client").$Enums.WhatsAppStatus;
            phone: string | null;
            reviewedBy: {
                uid: string;
                name: string;
            } | null;
            reviewedAt: Date | null;
            section: {
                uid: string;
                name: string;
            } | null;
            text: string | null;
            sentAt: Date;
            mediaMime: string | null;
            mediaName: string | null;
            sender: {
                uid: string;
                name: string;
                warehouse: {
                    uid: string;
                    name: string;
                } | null;
            } | null;
            profileName: string | null;
            mediaStatus: import(".prisma/client").$Enums.WhatsAppMediaStatus;
            mediaAttempts: number;
        }[];
    }>;
    setStatus(id: string, dto: SetStatusDto, user: any): Promise<{
        ok: boolean;
    }>;
    setSection(id: string, dto: SetSectionDto): Promise<{
        ok: boolean;
    }>;
    media(id: string, user: any, res: Response): Promise<void>;
    retry(id: string, user: any): Promise<{
        ok: boolean;
    }>;
    listSections(user: any): import(".prisma/client").Prisma.PrismaPromise<{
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
    createSection(dto: CreateSectionDto): Promise<{
        uid: string;
        name: string;
    }>;
    updateSection(id: string, dto: UpdateSectionDto): Promise<{
        uid: string;
        name: string;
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
    updateSender(id: string, dto: UpdateSenderDto): Promise<{
        phone: string | null;
        active: boolean;
        sections: {
            uid: string;
        }[];
    }>;
}
