import { PrismaService } from '../../../prisma/prisma.service';
import { type ReadMessage, type ReadResult } from './reader';
import { ReadingService } from './reading.service';
export declare class OutsideReader {
    private prisma;
    private reading;
    constructor(prisma: PrismaService, reading: ReadingService);
    private group;
    private waiting;
    groups(): Promise<{
        groupId: string;
        name: string;
        unread: number;
    }[]>;
    guide(uid: string): Promise<string>;
    unread(uid: string): Promise<{
        before: ReadMessage[];
        list: ReadMessage[];
        after: number;
    }>;
    save(uid: string, results: ReadResult[]): Promise<{
        saved: number;
        skipped: number;
        needsReview: {
            ref: string;
            question: string | null;
        }[];
        days: string[];
        unreadLeft: number;
    }>;
    daySummary(uid: string, day: string, text: string): Promise<void>;
}
