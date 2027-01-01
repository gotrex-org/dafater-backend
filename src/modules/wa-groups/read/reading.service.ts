import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Prisma, WaGroup } from '@prisma/client';
import { localDayOf, localDayRange } from '../../../common/local-day';
import { PrismaService } from '../../../prisma/prisma.service';
import { ClaudeReader, canSee, readerProblem, type GroupContext, type ReadMessage } from './reader';
import { applyRules, describe, type Movement, type ProductRef, type RuleData } from './rules';

const BATCH = 20;
const BATCH_BYTES = 12 * 1024 * 1024; // حد الطلب 32 ميجا، و base64 يزيد الحجم الثلث
const FILE_BYTES = 5 * 1024 * 1024;
const CONTEXT = 8;
const MAX_TRIES = 4;
const RETRY_MS = 10 * 60_000;

/** ما لا يحتاج النموذج: إما سؤال للمستخدم أو ليست بضاعة. null = يُقرأ. */
export function withoutReader(m: { type: string; text: string | null; typed: string | null; mediaMime: string | null; mediaError: string | null; size: number }): { question: string | null } | null {
  if (m.text || m.typed) return null;
  if (m.type === 'audio') return { question: 'رسالة صوتية. اسمعها واكتب ما فيها' };
  if (['sticker', 'location', 'contacts', 'poll'].includes(m.type)) return { question: null };
  if (m.mediaError) return { question: `${m.mediaError}. افتح الرسالة من واتساب واكتب ما فيها` };
  if (!canSee(m.mediaMime) || m.size > FILE_BYTES) return { question: 'لا يمكن قراءة هذا الملف. افتحه واكتب ما فيه' };
  return null;
}

/** يقرأ الرسائل المنتظرة في الخلفية، ثم يكتب ملخص أيامها. */
@Injectable()
export class ReadingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('WaGroups');
  reader = new ClaudeReader();
  lastError: string | null = null;
  busy = false;
  private again = false;
  private timer?: ReturnType<typeof setInterval>;

  constructor(private prisma: PrismaService) {}

  get configured() { return this.reader.configured; }
  onModuleInit() { this.timer = setInterval(() => this.kick(), RETRY_MS); this.timer.unref(); }
  onModuleDestroy() { clearInterval(this.timer); }

  kick() {
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    void this.drain().catch((e) => this.logger.error(`القراءة: ${e?.message}`)).finally(() => { this.busy = false; });
  }

  private async drain() {
    do {
      this.again = false;
      for (const g of await this.prisma.waGroup.findMany({ where: { active: true }, include: { warehouse: true } })) await this.group(g, g.warehouse?.name ?? null);
    } while (this.again);
  }

  async products(): Promise<ProductRef[]> {
    return this.prisma.product.findMany({ where: { hidden: false, service: false }, select: { id: true, name: true, unit: true }, orderBy: { id: 'asc' } });
  }

  async rules(groupId: number): Promise<RuleData[]> {
    return (await this.prisma.waRule.findMany({ where: { groupId }, orderBy: { id: 'asc' } })).map((r) => r.data as unknown as RuleData);
  }

  private async group(g: WaGroup, warehouse: string | null) {
    const context: GroupContext = { name: g.name, warehouse, instructions: g.instructions, rules: await this.rules(g.id), products: await this.products() };
    const days = new Set<string>();
    const tried: number[] = [];
    for (;;) {
      const rows = await this.prisma.waGroupMessage.findMany({
        where: { groupId: g.id, revoked: false, corrected: false, id: { notIn: tried }, OR: [{ readStatus: 'PENDING' }, { readStatus: 'FAILED', attempts: { lt: MAX_TRIES } }] },
        orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], take: BATCH, include: { file: { select: { size: true } } },
      });
      if (!rows.length) break;
      const batch: typeof rows = [];
      let bytes = 0;
      for (const m of rows) {
        const size = m.file?.size ?? 0;
        const skip = withoutReader({ ...m, size });
        if (skip) {
          tried.push(m.id);
          await this.prisma.waGroupMessage.update({ where: { id: m.id }, data: { readStatus: skip.question ? 'UNCLEAR' : 'READ', question: skip.question, goods: !!skip.question } });
          continue;
        }
        const seen = canSee(m.mediaMime) && size <= FILE_BYTES ? size : 0;
        if (batch.length && bytes + seen > BATCH_BYTES) break;
        bytes += seen;
        batch.push(m);
      }
      if (!batch.length) continue;
      if (!this.configured) break;
      tried.push(...batch.map((m) => m.id));
      if (await this.batch(context, g.id, batch.map((m) => m.id))) batch.forEach((m) => days.add(localDayOf(m.sentAt)));
      else break; // نفس العطل غالباً سيتكرر الآن، والمؤقت يعيد المحاولة
    }
    for (const day of days) await this.digest(context, g.id, day);
  }

  private async batch(context: GroupContext, groupId: number, ids: number[]): Promise<boolean> {
    const rows = await this.prisma.waGroupMessage.findMany({ where: { id: { in: ids } }, orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], include: { file: true } });
    const before = await this.prisma.waGroupMessage.findMany({
      where: { groupId, revoked: false, id: { notIn: ids }, sentAt: { lte: rows[0].sentAt } }, orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: CONTEXT,
    });
    const shape = (m: Omit<(typeof rows)[number], 'file'>): ReadMessage => ({
      ref: `m${m.id}`, sender: m.senderName ?? 'غير معروف', at: m.sentAt.toLocaleString('sv-SE', { timeZone: 'Africa/Cairo' }).slice(0, 16),
      text: [m.text, m.typed].filter(Boolean).join('\n') || (m.type === 'text' ? null : `(${m.type})`),
    });
    let results;
    try {
      results = await this.reader.read(context, before.reverse().map(shape), rows.map((m) => ({
        ...shape(m), ...(m.file && canSee(m.mediaMime) && m.file.size <= FILE_BYTES ? { file: { mime: m.mediaMime!, data: m.file.data } } : {}),
      })));
      this.lastError = null;
    } catch (e: any) {
      this.lastError = readerProblem(e);
      this.logger.error(`القراءة: ${e?.message}`);
      await this.prisma.waGroupMessage.updateMany({ where: { id: { in: ids } }, data: { readStatus: 'FAILED', attempts: { increment: 1 } } });
      return false;
    }
    for (const m of rows) {
      const r = results.find((x) => x.ref.replace(/[[\]\s]/g, '') === `m${m.id}`);
      if (!r) { await this.prisma.waGroupMessage.update({ where: { id: m.id }, data: { readStatus: 'FAILED', attempts: { increment: 1 } } }); continue; }
      const good = r.movements.filter((x) => x.item.trim() && Number.isFinite(x.qty) && x.qty > 0);
      const question = r.unclear?.trim() || (good.length < r.movements.length ? 'الكمية غير واضحة. اكتبها' : null);
      await this.write(m.id, good.map((x) => {
        const guess = context.products.find((p) => `p${p.id}` === x.product?.trim())?.id ?? null;
        return {
          guessId: guess,
          ...applyRules({ direction: x.direction, rawItem: x.item.trim(), rawQty: x.qty, rawUnit: x.unit?.trim() || null, vehicleNo: x.vehicle?.trim() || null, partyName: x.party?.trim() || null, productId: guess }, context.rules, context.products),
        };
      }), { goods: r.goods || !!good.length, readStatus: question ? 'UNCLEAR' : 'READ', question });
    }
    return true;
  }

  /** لا يمس رسالة عدّلها المستخدم أو سجّلها أثناء القراءة. */
  private async write(messageId: number, list: (Movement & { guessId: number | null })[], data: Prisma.WaGroupMessageUpdateInput) {
    await this.prisma.$transaction(async (tx) => {
      const free = await tx.waGroupMessage.count({ where: { id: messageId, corrected: false, movements: { none: { OR: [{ recordUid: { not: null } }, { recordType: 'NONE' }] } } } });
      if (!free) return;
      await tx.waMovement.deleteMany({ where: { messageId } });
      await tx.waGroupMessage.update({ where: { id: messageId }, data });
      if (list.length) await tx.waMovement.createMany({ data: list.map((m) => ({ ...m, messageId })) });
    });
  }

  async digest(context: GroupContext, groupId: number, day: string) {
    const rows = await this.prisma.waGroupMessage.findMany({
      where: { groupId, revoked: false, sentAt: localDayRange(day, day) }, orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], include: { movements: true },
    });
    if (!rows.length) return;
    const lines = rows.map((m) => {
      const said = [m.text, m.typed].filter(Boolean).join(' ') || `(${m.type})`;
      const read = m.movements.length ? describe(m.movements) : m.readStatus === 'UNCLEAR' ? `غير واضحة: ${m.question}` : 'ليست بضاعة';
      return `- ${m.senderName ?? ''}: ${said} ⟵ ${read}`;
    });
    try {
      const text = await this.reader.digest(context, day, lines);
      await this.prisma.waDigest.upsert({ where: { groupId_day: { groupId, day } }, create: { groupId, day, text }, update: { text } });
    } catch (e: any) { this.logger.error(`ملخص ${day}: ${e?.message}`); }
  }
}
