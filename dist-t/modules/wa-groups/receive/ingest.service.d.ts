import { PrismaService } from '../../../prisma/prisma.service';
import type { ChatMessage } from './chat-message';
export declare class IngestService {
    private prisma;
    constructor(prisma: PrismaService);
    known(groupId: number): Promise<Set<string>>;
    save(groupId: number, list: ChatMessage[]): Promise<void>;
    private change;
}
