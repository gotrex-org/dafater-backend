import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Prisma, WaGroup } from '@prisma/client';
import { localDayOf, localDayRange } from '../../../common/local-day';
import { PrismaService } from '../../../prisma/prisma.service';
import { cleanNo, paperDay, totalProblem } from './paper';
import { ClaudeReader, canSee, readerProblem, type GroupContext, type ReadMessage, type ReadResult } from './reader';
import { applyRules, describe, type Movement, type ProductRef, type RuleData } from './rules';

const BATCH = 20;
const BATCH_BYTES = 12 * 1024 * 1024; // حد الطلب 32 ميجا، و base64 يزيد الحجم الثلث
const FILE_BYTES = 5 * 1024 * 1024;
const CONTEXT = 8;
const MAX_TRIES = 4;
const RETRY_MS = 10 * 60_000;
/** لم تُقرأ، ولم يراجعها المستخدم */
export const WAITING = { revoked: false, corrected: false } satisfies Prisma.WaGroupMessageWhereInput;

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

  async context(g: WaGroup, warehouse: string | null): Promise<GroupContext> {
    return { name: g.name, warehouse, instructions: g.instructions, rules: await this.rules(g.id), products: await this.products() };
  }

  /** الرسائل التالية للقراءة. ما لا يُقرأ (صوت، ملف غير متاح) يُكتب سؤاله للمستخدم ويُتخطى. */
  async next(groupId: number, o: { tried?: number[]; take: number; bytes: number; each?: number; retry?: boolean; pdf: boolean }) {
    const tried = [...(o.tried ?? [])];
    for (;;) {
      const rows = await this.prisma.waGroupMessage.findMany({
        where: { groupId, ...WAITING, id: { notIn: tried }, OR: [{ readStatus: 'PENDING' }, { readStatus: 'FAILED', ...(o.retry ? {} : { attempts: { lt: MAX_TRIES } }) }] },
        orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], take: o.take, include: { file: { select: { size: true } } },
      });
      if (!rows.length) return [];
      const batch: number[] = [];
      let bytes = 0;
      for (const m of rows) {
        const size = m.file?.size ?? 0;
        const skip = withoutReader({ ...m, size }) ?? (!o.pdf && m.mediaMime === 'application/pdf' && !m.text && !m.typed ? { question: 'ملف PDF. افتحه واكتب ما فيه' } : null);
        if (skip) {
          tried.push(m.id);
          await this.prisma.waGroupMessage.update({ where: { id: m.id }, data: { readStatus: skip.question ? 'UNCLEAR' : 'READ', question: skip.question, goods: !!skip.question } });
          continue;
        }
        const seen = canSee(m.mediaMime) && size <= FILE_BYTES ? Math.min(size, o.each ?? size) : 0; // each: حجمها بعد التصغير
        if (batch.length && bytes + seen > o.bytes) break;
        bytes += seen;
        batch.push(m.id);
      }
      if (batch.length) return batch;
    }
  }

  /** الرسائل المطلوبة بملفاتها، وما قبلها للسياق. */
  async load(groupId: number, ids: number[]) {
    const rows = await this.prisma.waGroupMessage.findMany({ where: { id: { in: ids } }, orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], include: { file: true } });
    const before = await this.prisma.waGroupMessage.findMany({
      where: { groupId, revoked: false, id: { notIn: ids }, sentAt: { lte: rows[0].sentAt } }, orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: CONTEXT,
    });
    const shape = (m: (typeof before)[number]): ReadMessage => ({
      ref: `m${m.id}`, sender: m.senderName ?? 'غير معروف', at: m.sentAt.toLocaleString('sv-SE', { timeZone: 'Africa/Cairo' }).slice(0, 16),
      text: [m.text, m.typed].filter(Boolean).join('\n') || (m.type === 'text' ? null : `(${m.type})`),
    });
    const list = rows.map((m): ReadMessage => ({ ...shape(m), ...(m.file && canSee(m.mediaMime) && m.file.size <= FILE_BYTES ? { file: { mime: m.mediaMime!, data: m.file.data } } : {}) }));
    return { rows, before: before.reverse().map(shape), list };
  }

  private async group(g: WaGroup, warehouse: string | null) {
    const context = await this.context(g, warehouse);
    const days = new Set<string>();
    const tried: number[] = [];
    for (;;) {
      const ids = await this.next(g.id, { tried, take: BATCH, bytes: BATCH_BYTES, pdf: true });
      if (!ids.length || !this.configured) break;
      tried.push(...ids);
      const read = await this.batch(context, g.id, ids);
      if (!read) break; // نفس العطل غالباً سيتكرر الآن، والمؤقت يعيد المحاولة
      read.forEach((d) => days.add(d));
    }
    for (const day of days) await this.digest(context, g.id, day);
  }

  /** يرجع أيام ما قُرئ، أو null لو تعذرت القراءة. */
  private async batch(context: GroupContext, groupId: number, ids: number[]): Promise<string[] | null> {
    const { rows, before, list } = await this.load(groupId, ids);
    let results: ReadResult[];
    try {
      results = await this.reader.read(context, before, list);
      this.lastError = null;
    } catch (e: any) {
      this.lastError = readerProblem(e);
      this.logger.error(`القراءة: ${e?.message}`);
      await this.prisma.waGroupMessage.updateMany({ where: { id: { in: ids } }, data: { readStatus: 'FAILED', attempts: { increment: 1 } } });
      return null;
    }
    const missing = await this.apply(context, rows, results);
    if (missing.length) await this.prisma.waGroupMessage.updateMany({ where: { id: { in: missing } }, data: { readStatus: 'FAILED', attempts: { increment: 1 } } });
    return rows.map((m) => localDayOf(m.sentAt));
  }

  /** يطبق القواعد على القراءة ويحفظها. يرجع ما لم تصل له نتيجة. */
  async apply(context: GroupContext, rows: { id: number; sentAt: Date }[], results: ReadResult[]): Promise<number[]> {
    const missing: number[] = [];
    for (const m of rows) {
      const r = results.find((x) => x.ref.replace(/[[\]\s]/g, '') === `m${m.id}`);
      if (!r) { missing.push(m.id); continue; }
      const good = r.movements.filter((x) => x.item.trim() && Number.isFinite(x.qty) && x.qty > 0);
      const price = (x: (typeof good)[number]) => (x.price !== null && Number.isFinite(x.price) && x.price > 0 ? x.price : null);
      const total = r.doc_total !== null && Number.isFinite(r.doc_total) && r.doc_total > 0 ? r.doc_total : null;
      const question = r.unclear?.trim() || (good.length < r.movements.length ? 'الكمية غير واضحة. اكتبها' : null) || totalProblem(good.map((x) => ({ qty: x.qty, price: price(x) })), total);
      await this.write(m.id, good.map((x) => {
        const guess = context.products.find((p) => `p${p.id}` === x.product?.trim())?.id ?? null;
        return {
          guessId: guess,
          ...applyRules({ direction: x.direction, rawItem: x.item.trim(), rawQty: x.qty, rawUnit: x.unit?.trim() || null, rawPrice: price(x), vehicleNo: x.vehicle?.trim() || null, partyName: x.party?.trim() || null, productId: guess }, context.rules, context.products),
        };
      }), {
        goods: r.goods || !!good.length, readStatus: question ? 'UNCLEAR' : 'READ', question,
        docNo: cleanNo(r.doc_no), docDate: paperDay(r.doc_date, localDayOf(m.sentAt)), docTotal: total,
      });
    }
    return missing;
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
