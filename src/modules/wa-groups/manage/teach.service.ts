import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ReadingService } from '../read/reading.service';
import { cleanNo } from '../read/paper';
import { applyRules, suggestRules, type Edited, type Rule } from '../read/rules';
import { norm } from '../text';
import type { ReadingDto, RecordDto, SaveReadingDto } from './dto';
import { GroupsService } from './groups.service';

const DONE = { OR: [{ recordUid: { not: null } }, { recordType: 'NONE' as const }] };
const REREAD_DAYS = 7;

/** تصحيح القراءة، وما يتعلمه منه، وربط الحركة بما سُجل في دفاتر. */
@Injectable()
export class TeachService {
  constructor(private prisma: PrismaService, private groups: GroupsService, private reading: ReadingService) {}

  private async load(uid: string) {
    const m = await this.prisma.waGroupMessage.findUnique({ where: { uid }, include: { movements: { orderBy: { id: 'asc' } } } });
    if (!m) throw new NotFoundException('الرسالة غير موجودة');
    return m;
  }

  private async edited(dto: ReadingDto) {
    const uids = dto.movements.flatMap((x) => x.productId || []);
    const products = await this.prisma.product.findMany({ where: { uid: { in: uids } }, select: { id: true, uid: true, name: true } });
    return dto.movements.map((x): Edited & { was?: number } => {
      const p = products.find((y) => y.uid === x.productId);
      if (x.productId && !p) throw new BadRequestException('الصنف غير موجود');
      return { was: x.was, direction: x.direction, productId: p?.id ?? null, item: p?.name ?? x.item.trim(), qty: x.qty, unit: x.unit?.trim() || null, price: x.price ?? null, vehicleNo: x.vehicleNo?.trim() || null, partyName: x.partyName?.trim() || null };
    });
  }

  async suggest(uid: string, dto: ReadingDto) {
    const m = await this.load(uid);
    const said = [m.text, dto.typed ?? m.typed].filter(Boolean).join('\n');
    return suggestRules(said, m.movements, await this.edited(dto)).map(({ key, text }) => ({ key, text }));
  }

  async save(uid: string, dto: SaveReadingDto) {
    const m = await this.load(uid);
    if (m.movements.some((x) => x.recordUid)) throw new BadRequestException('هذه الرسالة مسجلة في دفاتر. ألغِ ربطها أولاً ثم عدّلها');
    const after = await this.edited(dto);
    const typed = dto.typed === undefined ? m.typed : dto.typed.trim() || null;
    const rules = suggestRules([m.text, typed].filter(Boolean).join('\n'), m.movements, after).filter((r) => dto.learn.includes(r.key));
    await this.prisma.$transaction(async (tx) => {
      await tx.waMovement.deleteMany({ where: { messageId: m.id } });
      if (after.length) {
        await tx.waMovement.createMany({
          data: after.map(({ was, ...x }) => {
            const b = was === undefined ? undefined : m.movements[was];
            return { ...x, messageId: m.id, rawItem: b?.rawItem ?? x.item, rawQty: b?.rawQty ?? x.qty, rawUnit: b ? b.rawUnit : x.unit, rawPrice: b ? b.rawPrice : x.price, guessId: b?.guessId ?? null };
          }),
        });
      }
      await tx.waGroupMessage.update({ where: { id: m.id }, data: {
        typed, docNo: dto.docNo === undefined ? undefined : cleanNo(dto.docNo), docDate: dto.docDate, docTotal: dto.docTotal, corrected: true, goods: !!after.length, readStatus: 'READ', question: null,
      } });
      for (const r of rules) await this.learn(tx, m.groupId, r);
    });
    return { learned: rules.map((r) => r.text), updated: rules.length ? await this.reapply(m.groupId) : 0 };
  }

  private learn(tx: Prisma.TransactionClient, groupId: number, r: Rule) {
    const data = { kind: r.data.kind, text: r.text, data: r.data as unknown as Prisma.InputJsonValue };
    return tx.waRule.upsert({ where: { groupId_key: { groupId, key: r.key } }, create: { groupId, key: r.key, ...data }, update: data });
  }

  /** يطبق ما تعلمه على ما قرأه سابقاً ولم يراجعه المستخدم ولم يُسجل. يرجع عدد ما تغيّر. */
  private async reapply(groupId: number) {
    const [rules, products, rows] = await Promise.all([
      this.reading.rules(groupId), this.reading.products(),
      this.prisma.waMovement.findMany({ where: { message: { groupId, corrected: false }, recordUid: null, recordType: null } }),
    ]);
    let n = 0;
    for (const r of rows) {
      const x = applyRules({ ...r, productId: r.guessId }, rules, products);
      if (x.productId === r.productId && x.item === r.item && x.qty === r.qty && x.unit === r.unit && x.price === r.price) continue;
      await this.prisma.waMovement.update({ where: { id: r.id }, data: { productId: x.productId, item: x.item, qty: x.qty, unit: x.unit, price: x.price } });
      n++;
    }
    return n;
  }

  async rules(uid: string) {
    const g = await this.groups.find(uid);
    return this.prisma.waRule.findMany({ where: { groupId: g.id }, orderBy: { id: 'desc' }, select: { uid: true, kind: true, text: true, createdAt: true } });
  }

  async note(uid: string, text: string) {
    const g = await this.groups.find(uid);
    const t = text.trim();
    if (!t) throw new BadRequestException('اكتب ما تريد أن يتعلمه');
    await this.learn(this.prisma, g.id, { key: `note:${norm(t).slice(0, 200)}`, text: t, data: { kind: 'NOTE', text: t } });
  }

  async forget(uid: string, ruleUid: string) {
    const g = await this.groups.find(uid);
    const { count } = await this.prisma.waRule.deleteMany({ where: { uid: ruleUid, groupId: g.id } });
    if (!count) throw new NotFoundException('غير موجود');
    await this.reapply(g.id);
  }

  /** قراءة آخر أسبوع من جديد بعد تغيير التعليمات. ما راجعه المستخدم أو سجّله يبقى. */
  async reread(uid: string) {
    const g = await this.groups.find(uid);
    const { count } = await this.prisma.waGroupMessage.updateMany({
      where: { groupId: g.id, corrected: false, revoked: false, sentAt: { gte: new Date(Date.now() - REREAD_DAYS * 86_400_000) }, movements: { none: DONE } },
      data: { readStatus: 'PENDING', attempts: 0, question: null },
    });
    this.reading.kick();
    return { count };
  }

  /** بعد حفظ المستند من شاشته في دفاتر. لا يُنشئ شيئاً هنا. */
  async record(uid: string, dto: RecordDto) {
    const m = await this.load(uid);
    const rows = m.movements.filter((x) => x.direction === dto.direction);
    if (!rows.length) throw new BadRequestException('لا توجد حركة لتسجيلها');
    if (rows.some((x) => x.recordUid)) throw new BadRequestException('هذه الحركة مسجلة بالفعل');
    const uids = dto.uids ?? [];
    if (dto.type !== 'NONE') {
      const need = dto.type === 'ADJUSTMENT' ? rows.length : 1;
      const where = { uid: { in: uids } };
      const found = dto.type === 'MANIFEST' ? await this.prisma.manifest.count({ where })
        : dto.type === 'PURCHASE' ? await this.prisma.invoice.count({ where: { ...where, kind: 'PURCHASE' } })
        : await this.prisma.adjustment.count({ where });
      if (uids.length !== need || found !== need) throw new BadRequestException('المستند غير موجود');
    }
    await this.prisma.$transaction([
      ...rows.map((x, i) => this.prisma.waMovement.update({
        where: { id: x.id }, data: { recordType: dto.type, recordUid: dto.type === 'NONE' ? null : uids[dto.type === 'ADJUSTMENT' ? i : 0], recordedAt: new Date() },
      })),
      ...(dto.always ? [this.prisma.waGroup.update({ where: { id: m.groupId }, data: dto.direction === 'IN' ? { recordIn: dto.type } : { recordOut: dto.type } })] : []),
    ]);
  }

  /** يفك الربط فقط. المستند في دفاتر لا يتغيّر. */
  async unrecord(uid: string) {
    const m = await this.load(uid);
    await this.prisma.waMovement.updateMany({ where: { messageId: m.id }, data: { recordType: null, recordUid: null, recordedAt: null } });
  }
}
