import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { localDayRange } from '../../../common/local-day';
import type { MessagesQueryDto } from './whatsapp.dto';

const SELECT = {
  id: true, uid: true, waMessageId: true, phone: true, profileName: true, type: true, text: true, sentAt: true, replyToWaId: true,
  status: true, reviewedAt: true, reviewedBy: { select: { uid: true, name: true } },
  mediaStatus: true, mediaMime: true, mediaName: true, mediaAttempts: true,
  section: { select: { uid: true, name: true } },
  sender: { select: { uid: true, name: true, warehouse: { select: { uid: true, name: true } } } },
} satisfies Prisma.WhatsAppMessageSelect;

/** قراءة الرسائل فقط، مستقلة عن الاستقبال. لا تكتب شيئاً. */
@Injectable()
export class WhatsAppReaderService {
  constructor(private prisma: PrismaService) {}

  /** أحدث الرسائل، مرتبة من الأقدم إلى الأحدث، ومعها ما ترد عليه كل رسالة. */
  async list(q: Omit<MessagesQueryDto, 'blocked'> & { blocked?: boolean }) {
    const limit = q.limit ?? 50;
    const sentAt = localDayRange(q.from, q.to);
    const where: Prisma.WhatsAppMessageWhereInput = {
      allowed: !q.blocked,
      ...(q.status ? { status: q.status } : {}),
      ...(q.senderId ? { sender: { uid: q.senderId } } : {}),
      ...(q.sectionId === 'none' ? { sectionId: null } : q.sectionId ? { section: { uid: q.sectionId } } : {}),
      ...(sentAt ? { sentAt } : {}),
    };
    if (q.before) {
      const at = await this.prisma.whatsAppMessage.findUnique({ where: { uid: q.before }, select: { id: true, sentAt: true } });
      if (at) where.AND = { OR: [{ sentAt: { lt: at.sentAt } }, { sentAt: at.sentAt, id: { lt: at.id } }] };
    }
    const rows = await this.prisma.whatsAppMessage.findMany({ where, select: SELECT, orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: limit + 1 });
    const page = rows.slice(0, limit).reverse();

    const [quoted, changes] = await Promise.all([
      this.prisma.whatsAppMessage.findMany({
        where: { allowed: !q.blocked, waMessageId: { in: page.flatMap((m) => m.replyToWaId ?? []) } },
        select: { waMessageId: true, type: true, text: true, sender: { select: { name: true } }, profileName: true },
      }),
      // رسائل عدّلها المرسل أو حذفها بعد إرسالها
      this.prisma.whatsAppMessage.findMany({
        where: { allowed: !q.blocked, type: { in: ['edit', 'revoke'] }, replyToWaId: { in: page.map((m) => m.waMessageId) } },
        select: { replyToWaId: true, type: true }, orderBy: { id: 'asc' },
      }),
    ]);
    const quote = new Map(quoted.map(({ waMessageId, sender, profileName, ...r }) => [waMessageId, { ...r, senderName: sender?.name ?? profileName }]));
    const change = new Map(changes.map((c) => [c.replyToWaId, c.type]));

    return {
      hasMore: rows.length > limit,
      data: page.map(({ id: _id, waMessageId, replyToWaId, ...m }) => ({
        ...m,
        isReply: !!replyToWaId,
        replyTo: (replyToWaId && quote.get(replyToWaId)) || null,
        changedLater: change.get(waMessageId) ?? null,
      })),
    };
  }

  /** عدد الجديد: الكل، وكل قسم، وبدون قسم، والأرقام غير المسموحة للمالك. */
  async counts(owner: boolean) {
    const [groups, sections, blocked] = await Promise.all([
      this.prisma.whatsAppMessage.groupBy({ by: ['sectionId'], where: { allowed: true, status: 'NEW' }, _count: { _all: true } }),
      this.prisma.whatsAppSection.findMany({ select: { id: true, uid: true } }),
      owner ? this.prisma.whatsAppMessage.count({ where: { allowed: false, status: 'NEW' } }) : 0,
    ]);
    const of = (id: number | null) => groups.find((g) => g.sectionId === id)?._count._all ?? 0;
    return {
      new: groups.reduce((n, g) => n + g._count._all, 0),
      unsorted: of(null),
      sections: Object.fromEntries(sections.map((s) => [s.uid, of(s.id)])),
      blocked,
    };
  }
}
