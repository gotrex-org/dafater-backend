import { PrismaService } from '../../../prisma/prisma.service';
import { ReadingService } from '../read/reading.service';
import type { ReadingDto, RecordDto, SaveReadingDto } from './dto';
import { GroupsService } from './groups.service';
export declare class TeachService {
    private prisma;
    private groups;
    private reading;
    constructor(prisma: PrismaService, groups: GroupsService, reading: ReadingService);
    private load;
    private edited;
    suggest(uid: string, dto: ReadingDto): Promise<{
        key: string;
        text: string;
    }[]>;
    save(uid: string, dto: SaveReadingDto): Promise<{
        learned: string[];
        updated: number;
    }>;
    private learn;
    private reapply;
    rules(uid: string): Promise<{
        uid: string;
        createdAt: Date;
        kind: import(".prisma/client").$Enums.WaRuleKind;
        text: string;
    }[]>;
    note(uid: string, text: string): Promise<void>;
    forget(uid: string, ruleUid: string): Promise<void>;
    reread(uid: string): Promise<{
        count: number;
    }>;
    record(uid: string, dto: RecordDto): Promise<void>;
    unrecord(uid: string): Promise<void>;
}
