import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate } from '../../common/pagination';
import { NotificationsQueryDto } from './dto/notifications.dto';

/** إشعارات المستخدم الحالي فقط: كل استعلام مقيّد بـ userId. */
@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async list(userId: number, q: NotificationsQueryDto) {
    return paginate(this.prisma.notification as any, { page: q.page, pageSize: q.pageSize }, {
      where: {
        userId,
        ...(q.status ? { readAt: q.status === 'unread' ? null : { not: null } } : {}),
      },
      select: { uid: true, title: true, body: true, url: true, createdAt: true, readAt: true },
      orderBy: { id: 'desc' },
    });
  }

  async unreadCount(userId: number) {
    return { count: await this.prisma.notification.count({ where: { userId, readAt: null } }) };
  }

  async setRead(userId: number, uid: string, read: boolean) {
    await this.prisma.notification.updateMany({
      where: { userId, uid, readAt: read ? null : { not: null } }, data: { readAt: read ? new Date() : null },
    });
    return { ok: true };
  }

  async readAll(userId: number) {
    await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }
}
