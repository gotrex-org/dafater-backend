import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PartyNotifier } from './party-notifier';
import { PushService } from './push.service';
import { RequestTracker } from './request-tracker';
export declare class PushDispatcher implements OnModuleInit, OnModuleDestroy {
    private prisma;
    private push;
    private tracker;
    private parties;
    private readonly log;
    private timer?;
    private running;
    private purgedAt;
    constructor(prisma: PrismaService, push: PushService, tracker: RequestTracker, parties: PartyNotifier);
    onModuleInit(): void;
    onModuleDestroy(): void;
    tick(): Promise<void>;
    private purge;
    private dispatch;
}
