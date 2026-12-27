import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { readyGroups } from './event-groups';
import { creatorOf, lookupNames } from './lookup-names';
import { PushService } from './push.service';
import { RequestTracker } from './request-tracker';
import { CashRow, composeMessage, netChanges } from './treasury-changes';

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
        await this.purge();
      }
    } catch (e: any) {
      this.log.error(`dispatch failed: ${e?.message}`);
    } finally {
      this.running = false;
    }
  }

  // حدث لم يدخل بعد في تقفيل خزنته يبقى، مهما كان قديماً
  private purge() {
    const old = new Date(Date.now() - KEEP_DAYS * 86_400_000);
    return this.prisma.$executeRaw`
      DELETE FROM "TreasuryEvent" e WHERE e."processedAt" < ${old} AND NOT EXISTS (
        SELECT 1 FROM "TreasuryClosing" c WHERE c."treasuryId" <> ALL(e."closedFor") AND c."treasuryId" IN (
          (e."before"->>'treasuryId')::int, (e."before"->>'treasuryId2')::int,
          (e."after"->>'treasuryId')::int, (e."after"->>'treasuryId2')::int))`;
  }

  private async dispatch() {
    const events = (await this.prisma.treasuryEvent.findMany({
      where: { processedAt: null }, orderBy: { id: 'asc' }, take: 1000,
    })) as unknown as Event[];
    if (!events.length) return;
    const groups = readyGroups(events, (at) => this.tracker.during(at), Date.now());
    if (!groups.length) return;

    // نعلّمها قبل الإرسال: الأسوأ إشعار ناقص لو السيرفر وقع، وليس إشعارات مكررة
    const processedAt = new Date();
    await this.prisma.$transaction(groups.map((g) => this.prisma.treasuryEvent.updateMany({
      where: { id: { in: g.events.map((e) => e.id) } },
      data: { processedAt, groupId: g.events[0].id, actor: g.actor ?? null },
    })));

    const users = await this.prisma.user.findMany({
      where: { notifyTreasuryIds: { isEmpty: false } },
      select: { id: true, notifyTreasuryIds: true, pushSubscriptions: true },
    });
    if (!users.length) return;
    const watched = await this.prisma.treasuryAccount.findMany({
      where: { uid: { in: users.flatMap((u) => u.notifyTreasuryIds) } },
      select: { id: true, uid: true, name: true, currency: true },
    });
    const names = await lookupNames(this.prisma, groups.flatMap((g) => g.events));

    for (const g of groups) {
      for (const t of watched) {
        const changes = netChanges(g.events, t.id);
        const actor = g.actor ?? creatorOf(changes, names);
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

}
