import { NotificationsQueryDto } from './dto/notifications.dto';
import { NotificationsService } from './notifications.service';
export declare class NotificationsController {
    private service;
    constructor(service: NotificationsService);
    list(q: NotificationsQueryDto, user: any): Promise<import("../../common/pagination").Paginated<unknown>>;
    unreadCount(user: any): Promise<{
        count: number;
    }>;
    readAll(user: any): Promise<{
        ok: boolean;
    }>;
    read(id: string, user: any): Promise<{
        ok: boolean;
    }>;
    unread(id: string, user: any): Promise<{
        ok: boolean;
    }>;
}
