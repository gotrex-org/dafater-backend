import { OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
export declare class WatchersSync implements OnApplicationBootstrap {
    private prisma;
    private readonly log;
    constructor(prisma: PrismaService);
    onApplicationBootstrap(): Promise<void>;
    private sync;
}
