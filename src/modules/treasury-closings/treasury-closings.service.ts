import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { paginate } from '../../common/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { creatorOf, lookupNames } from '../push/lookup-names';
import { describeChange } from '../push/treasury-changes';
import { changesSince, ClosingEvent, round2, totals } from './closing-changes';
import { CreateClosingDto } from './dto/treasury-closings.dto';

type Tx = Prisma.TransactionClient;
interface Closer { intId: number; closeTreasuryIds?: string[] }
interface Treasury { id: number; uid: string; name: string; currency: string }

const CHANGED = 'تغيّر رصيد الخزنة أثناء المراجعة. راجع الأرقام ثم أكّد من جديد';
// كل القراءات من نفس اللحظة: الرصيد والحركات متطابقان دائماً
const SNAPSHOT = { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead };

const involves = (id: number) => Prisma.sql`${id} IN (
  (e."before"->>'treasuryId')::int, (e."before"->>'treasuryId2')::int,
  (e."after"->>'treasuryId')::int, (e."after"->>'treasuryId2')::int) AND ${id} <> ALL(e."closedFor")`;

/**
 * تقفيل الخزنة لمن حُددت له في watchers.config.ts فقط. غيره، ولو كان المالك، لا يرى شيئاً،
 * والتقفيل لا يُسجل في سجل النشاط ولا يرسل إشعاراً.
 */
@Injectable()
export class TreasuryClosingsService {
  constructor(private prisma: PrismaService) {}

  status(user: Closer) {
    return this.prisma.$transaction(async (tx) => {
      const list = await tx.treasuryAccount.findMany({
        where: { uid: { in: user.closeTreasuryIds ?? [] } }, orderBy: { name: 'asc' },
        select: { id: true, uid: true, name: true, currency: true },
      });
      return Promise.all(list.map((t) => this.describe(tx, t)));
    }, SNAPSHOT);
  }

  history(user: Closer, q: PaginationQueryDto) {
    const allowed = user.closeTreasuryIds ?? [];
    return paginate(this.prisma.treasuryClosing as any, { page: q.page, pageSize: q.pageSize }, {
      where: { treasury: { uid: { in: q.treasuryId ? allowed.filter((u) => u === q.treasuryId) : allowed } } },
      select: { uid: true, system: true, actual: true, oldChanges: true, note: true, createdAt: true },
      orderBy: { id: 'desc' },
    });
  }

  async close(user: Closer, dto: CreateClosingDto) {
    if (!user.closeTreasuryIds?.includes(dto.treasuryId)) throw new NotFoundException('الخزنة غير موجودة');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const t = await tx.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { id: true } });
        if (!t) throw new NotFoundException('الخزنة غير موجودة');
        const s = await this.read(tx, t.id);
        if (s.seen !== dto.seen) throw new ConflictException(CHANGED);
        const closing = await tx.treasuryClosing.create({
          data: {
            treasuryId: t.id, userId: user.intId, prevId: s.last?.id ?? 0, system: s.balance, actual: round2(dto.actual),
            oldChanges: s.changes.filter((c) => c.kind !== 'new').length, note: dto.note?.trim() || null, createdAt: s.now,
          },
          select: { uid: true, system: true, actual: true, createdAt: true },
        });
        await tx.$executeRaw`UPDATE "TreasuryEvent" e SET "closedFor" = array_append(e."closedFor", ${t.id}::int) WHERE ${involves(t.id)}`;
        return closing;
      }, SNAPSHOT);
    } catch (e: any) {
      // تقفيل آخر أو حركة في نفس اللحظة
      if (e?.code === 'P2002' || e?.code === 'P2034' || e?.meta?.code === '40001') throw new ConflictException(CHANGED);
      throw e;
    }
  }

  private async read(tx: Tx, treasuryId: number) {
    const now = new Date();
    const [{ balance }] = await tx.$queryRaw<{ balance: number }[]>`
      SELECT t."opening"
        + COALESCE((SELECT sum(x."cashIn" - x."cashOut") FROM "Transaction" x WHERE x."treasuryId" = t."id"), 0)
        + COALESCE((SELECT sum(x."cashIn2" - x."cashOut2") FROM "Transaction" x WHERE x."treasuryId2" = t."id"), 0) AS balance
      FROM "TreasuryAccount" t WHERE t."id" = ${treasuryId}`;
    const last = await tx.treasuryClosing.findFirst({ where: { treasuryId }, orderBy: { id: 'desc' } });
    const events = last
      ? await tx.$queryRaw<ClosingEvent[]>`SELECT e.* FROM "TreasuryEvent" e WHERE ${involves(treasuryId)} ORDER BY e."id"`
      : [];
    return {
      now, last, events, balance: round2(balance),
      changes: last ? changesSince(events, treasuryId, last.createdAt) : [],
      seen: [last?.id ?? 0, events.length, events[events.length - 1]?.id ?? 0, round2(balance)].join(':'),
    };
  }

  private async describe(tx: Tx, t: Treasury) {
    const { last, events, balance, changes, seen } = await this.read(tx, t.id);
    const names = await lookupNames(tx, events);
    const sum = totals(changes, t.id);
    return {
      treasuryId: t.uid, name: t.name, currency: t.currency, balance, seen,
      last: last && { system: last.system, actual: last.actual, note: last.note, createdAt: last.createdAt },
      ...sum,
      // تعديل الرصيد الافتتاحي مثلاً: غيّر الرصيد بدون حركة
      otherEffect: last ? round2(balance - last.system - sum.cashIn + sum.cashOut - sum.oldEffect) : 0,
      changes: changes.map((c) => ({
        kind: c.kind, at: c.at, delta: c.delta, date: (c.change.after ?? c.change.before)!.date,
        text: describeChange(c.change, t.id, t.currency, names), actor: c.actor ?? creatorOf(c.group, names) ?? null,
      })).reverse(),
    };
  }
}
