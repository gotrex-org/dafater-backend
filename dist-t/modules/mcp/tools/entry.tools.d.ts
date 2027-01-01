import { PrismaService } from '../../../prisma/prisma.service';
import { EntriesService } from '../entries/entries.service';
import { McpTool } from './tool';
export declare class EntryTools {
    private entries;
    private prisma;
    constructor(entries: EntriesService, prisma: PrismaService);
    tools(): McpTool[];
}
