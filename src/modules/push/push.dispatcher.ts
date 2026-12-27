import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventGroup, readyGroups } from './event-groups';
import { PushService } from './push.service';
import { RequestTracker } from './request-tracker';
import { CashRow, composeMessage, netChanges, Names } from './treasury-changes';

const TICK_MS = 3_000;
const PURGE_EVERY_MS = 3_600_000;
const KEEP_DAYS = 7;

interface Event { id: number; txid: string; at: Date; before: CashRow | null; after: CashRow | null }

@Injectable()
export class PushDispatcher implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(PushDispatcher.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private purgedAt = 0;

  constructor(private prisma: PrismaService, private push: PushService, private tracker: RequestTracker) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), TICK_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.dispatch();
      if (Date.now() - this.purgedAt > PURGE_EVERY_MS) {
        this.purgedAt = Date.now();
        await this.prisma.treasuryEvent.deleteMany({
          where: { processedAt: { lt: new Date(Date.now() - KEEP_DAYS * 86_400_000) } },
        });
      }
    } catch (e: any) {
      this.log.error(`dispatch failed: ${e?.message}`);
    } finally {
      this.running = false;
    }
  }

  private async dispatch() {
    const events = (await this.prisma.treasuryEvent.findMany({
      where: { processedAt: null }, orderBy: { id: 'asc' }, take: 1000,
    })) as unknown as Event[];
    if (!events.length) return;
    const groups = readyGroups(events, (at) => this.tracker.during(at), Date.now());
    if (!groups.length) return;

    // نعلّمها قبل الإرسال: الأسوأ إشعار ناقص لو السيرفر وقع، وليس إشعارات مكررة
    await this.prisma.treasuryEvent.updateMany({
      where: { id: { in: groups.flatMap((g) => g.events.map((e) => e.id)) } }, data: { processedAt: new Date() },
    });

    const users = await this.prisma.user.findMany({
      where: { notifyTreasuryIds: { isEmpty: false } },
      select: { id: true, notifyTreasuryIds: true, pushSubscriptions: true },
    });
    if (!users.length) return;
    const watched = await this.prisma.treasuryAccount.findMany({
      where: { uid: { in: users.flatMap((u) => u.notifyTreasuryIds) } },
      select: { id: true, uid: true, name: true, currency: true },
    });
    const names = await this.names(groups);

    for (const g of groups) {
      for (const t of watched) {
        const changes = netChanges(g.events, t.id);
        const actor = g.actor ?? this.creator(changes.map((c) => (c.before ? null : c.after!.createdById)), names.user);
        const message = composeMessage(changes, t, names, actor);
        if (!message) continue;
        await Promise.all(users.filter((u) => u.notifyTreasuryIds.includes(t.uid)).map(async (u) => {
          const url = `/treasury?t=${t.uid}`;
          // يُحفظ للجرس حتى لو لم يفعّل أي جهاز. رقمه في الرابط ليُعلَّم مقروءاً عند فتحه من الموبايل.
          const saved = await this.prisma.notification.create({ data: { userId: u.id, ...message, url }, select: { uid: true } });
          await Promise.all(u.pushSubscriptions.map((s) => this.push.send(s, { ...message, url: `${url}&n=${saved.uid}` })));
        }));
      }
    }
  }

  // بدون طلب معروف: الاسم فقط لو كل التغييرات إضافات سجلها نفس المستخدم
  private creator(ids: (number | null)[], user: (id: number) => string | undefined) {
    const [first] = ids;
    return first && ids.every((i) => i === first) ? user(first) : undefined;
  }

  private async names(groups: EventGroup<Event>[]): Promise<Names & { user: (id: number) => string | undefined }> {
    const rows = groups.flatMap((g) => g.events.flatMap((e) => [e.before, e.after])).filter((r): r is CashRow => !!r);
    const ids = (f: (r: CashRow) => (number | null)[]) => [...new Set(rows.flatMap(f).filter((x): x is number => !!x))];
    const select = { id: true, name: true } as const;
    const [party, category, treasury, user] = await Promise.all([
      this.prisma.party.findMany({ where: { id: { in: ids((r) => [r.partyId]) } }, select }),
      this.prisma.expenseCategory.findMany({ where: { id: { in: ids((r) => [r.categoryId]) } }, select }),
      this.prisma.treasuryAccount.findMany({ where: { id: { in: ids((r) => [r.treasuryId, r.treasuryId2]) } }, select }),
      this.prisma.user.findMany({ where: { id: { in: ids((r) => [r.createdById]) } }, select }),
    ]);
    const lookup = (list: { id: number; name: string }[]) => {
      const m = new Map(list.map((x) => [x.id, x.name]));
      return (id: number) => m.get(id);
    };
    return { party: lookup(party), category: lookup(category), treasury: lookup(treasury), user: lookup(user) };
  }
}
