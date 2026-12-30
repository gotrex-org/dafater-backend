import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { readyGroups } from './event-groups';
import { composePartyMessages, PartyInfo, PartyRawEvent } from './party-changes';
import { PushService } from './push.service';
import { RequestTracker } from './request-tracker';
import { ACCOUNT_WATCHERS } from './watchers.config';

type Event = PartyRawEvent & { id: number; txid: string; at: Date };

/** إشعارات حركة حسابات الأطراف. تُستدعى من دورة PushDispatcher. */
@Injectable()
export class PartyNotifier {
  constructor(private prisma: PrismaService, private push: PushService, private tracker: RequestTracker) {}

  purge(before: Date) {
    return this.prisma.partyEvent.deleteMany({ where: { processedAt: { lt: before } } });
  }

  async dispatch() {
    const events = (await this.prisma.partyEvent.findMany({
      where: { processedAt: null }, orderBy: { id: 'asc' }, take: 1000,
    })) as unknown as Event[];
    if (!events.length) return;
    const groups = readyGroups(events, (at) => this.tracker.during(at), Date.now());
    if (!groups.length) return;

    // نعلّمها قبل الإرسال: الأسوأ إشعار ناقص لو السيرفر وقع، وليس إشعارات مكررة
    await this.prisma.partyEvent.updateMany({
      where: { id: { in: groups.flatMap((g) => g.events.map((e) => e.id)) } }, data: { processedAt: new Date() },
    });

    const users = await this.prisma.user.findMany({
      where: ACCOUNT_WATCHERS, select: { id: true, pushSubscriptions: true },
    });
    if (!users.length) return;
    const rows = groups.flatMap((g) => g.events).flatMap((e) => [e.before, e.after]).filter((r) => !!r);
    const [parties, creators] = await Promise.all([
      this.prisma.party.findMany({
        where: { id: { in: [...new Set(rows.map((r) => r!.partyId))] } }, select: { id: true, uid: true, name: true, currency: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: [...new Set(rows.map((r) => r!.createdById).filter((x): x is number => !!x))] } }, select: { id: true, name: true },
      }),
    ]);
    const info = new Map<number, PartyInfo>(parties.map((p) => [p.id, p]));

    for (const g of groups) {
      // بدون طلب معروف: صاحب التسجيل، فقط لو كلها إضافات سجلها نفس المستخدم
      const first = g.events[0].after?.createdById;
      const creator = !g.actor && first && g.events.every((e) => !e.before && e.after?.createdById === first)
        ? creators.find((u) => u.id === first) : undefined;
      const actorId = g.actorId ?? creator?.id;
      const to = users.filter((u) => u.id !== actorId);
      if (!to.length) continue;
      for (const { url, ...message } of composePartyMessages(g.events, (id) => info.get(id), g.actor ?? creator?.name)) {
        await Promise.all(to.map((u) => this.push.deliver(u, message, url)));
      }
    }
  }
}
