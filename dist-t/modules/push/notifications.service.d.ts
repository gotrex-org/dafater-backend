import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsQueryDto } from './dto/notifications.dto';
export declare class NotificationsService {
    private prisma;
    constructor(prisma: PrismaService);
    list(userId: number, q: NotificationsQueryDto): Promise<import("../../common/pagination").Paginated<unknown>>;
    unreadCount(userId: number): Promise<{
        count: number;
    }>;
    setRead(userId: number, uid: string, read: boolean): Promise<{
        ok: boolean;
    }>;
    readAll(userId: number): Promise<{
        ok: boolean;
    }>;
}
