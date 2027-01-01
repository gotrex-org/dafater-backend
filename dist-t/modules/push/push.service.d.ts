import { PrismaService } from '../../prisma/prisma.service';
import { SubscribeDto } from './dto/push.dto';
export interface PushMessage {
    title: string;
    body: string;
    url?: string;
}
interface Target {
    id: number;
    endpoint: string;
    p256dh: string;
    auth: string;
}
export declare class PushService {
    private prisma;
    private readonly log;
    private keys?;
    constructor(prisma: PrismaService);
    private vapid;
    publicKey(): Promise<{
        key: string;
    }>;
    subscribe(userId: number, dto: SubscribeDto, userAgent?: string): Promise<{
        ok: boolean;
    }>;
    unsubscribe(userId: number, endpoint: string): Promise<{
        ok: boolean;
    }>;
    deliver(user: {
        id: number;
        pushSubscriptions: Target[];
    }, message: {
        title: string;
        body: string;
    }, url: string): Promise<void>;
    send(sub: Target, message: PushMessage): Promise<boolean>;
}
export {};
