import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
export declare const RETRY_DELAYS: number[];
export declare class WhatsAppMediaService implements OnModuleInit, OnModuleDestroy {
    private prisma;
    private readonly logger;
    private timer?;
    private running;
    private again;
    constructor(prisma: PrismaService);
    onModuleInit(): void;
    onModuleDestroy(): void;
    kick(): void;
    private drain;
    private download;
    private fetchFile;
}
