import { PrismaService } from '../../prisma/prisma.service';
import { ReportsService } from '../reports/reports.service';
import { ChatDto } from './dto/assistant.dto';
export declare class AssistantService {
    private prisma;
    private reports;
    constructor(prisma: PrismaService, reports: ReportsService);
    isConfigured(): boolean;
    private buildSnapshot;
    chat(dto: ChatDto): Promise<{
        reply: string;
    }>;
}
