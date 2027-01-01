import { PrismaService } from '../../../prisma/prisma.service';
import type { MessagesQueryDto } from './whatsapp.dto';
export declare class WhatsAppReaderService {
    private prisma;
    constructor(prisma: PrismaService);
    list(q: Omit<MessagesQueryDto, 'blocked'> & {
        blocked?: boolean;
    }): Promise<{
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
    counts(owner: boolean): Promise<{
        new: number;
        unsorted: number;
        sections: {
            [k: string]: number;
        };
        blocked: number;
    }>;
}
