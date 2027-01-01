import { PrismaService } from '../../../prisma/prisma.service';
import type { IncomingMessage } from './webhook-payload';
export declare class WhatsAppIngestService {
    private prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    save(incoming: IncomingMessage[]): Promise<void>;
}
