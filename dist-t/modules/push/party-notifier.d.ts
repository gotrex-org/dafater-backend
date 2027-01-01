import { PrismaService } from '../../prisma/prisma.service';
import { PushService } from './push.service';
import { RequestTracker } from './request-tracker';
export declare class PartyNotifier {
    private prisma;
    private push;
    private tracker;
    constructor(prisma: PrismaService, push: PushService, tracker: RequestTracker);
    purge(before: Date): import(".prisma/client").Prisma.PrismaPromise<import(".prisma/client").Prisma.BatchPayload>;
    dispatch(): Promise<void>;
}
