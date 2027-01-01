import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { localDayOf } from '../../../common/local-day';
import { PrismaService } from '../../../prisma/prisma.service';
import { smaller } from './image';
import { guideOf, type ReadMessage, type ReadResult } from './reader';
import { ReadingService, WAITING } from './reading.service';

const TAKE = 12;
const BYTES = 700 * 1024; // صور الدفعة بعد التصغير: أقل من 1 ميجا بعد base64، حتى تقبلها Claude
const IMAGE = 450 * 1024;

/** القراءة من Claude المربوط بدفاتر: يأخذ الرسائل ويرجع ما فهمه، بنفس قواعد القراءة التلقائية ونفس حفظها. */
@Injectable()
export class OutsideReader {
  constructor(private prisma: PrismaService, private reading: ReadingService) {}

  private async group(uid: string) {
    const g = await this.prisma.waGroup.findFirst({ where: { uid, active: true }, include: { warehouse: true } });
    if (!g) throw new NotFoundException('الجروب غير موجود');
    return g;
  }

  private waiting(groupId: number) {
    return this.prisma.waGroupMessage.count({ where: { groupId, ...WAITING, readStatus: { in: ['PENDING', 'FAILED'] } } });
  }

  async groups() {
    const list = await this.prisma.waGroup.findMany({ where: { active: true }, orderBy: { id: 'asc' } });
    return Promise.all(list.map(async (g) => ({ groupId: g.uid, name: g.name, unread: await this.waiting(g.id) })));
  }

  async guide(uid: string) {
    const g = await this.group(uid);
    return guideOf(await this.reading.context(g, g.warehouse?.name ?? null));
  }

  async unread(uid: string) {
    const g = await this.group(uid);
    const ids = await this.reading.next(g.id, { take: TAKE, bytes: BYTES, each: IMAGE, retry: true, pdf: false });
    if (!ids.length) return { before: [], list: [] as ReadMessage[], after: 0 };
    const { before, list } = await this.reading.load(g.id, ids);
    for (const m of list) {
      if (m.file?.mime === 'application/pdf') { delete m.file; m.text = `${m.text ?? ''} (معها ملف PDF لا يظهر هنا)`; }
      if (m.file) m.file = await smaller(Buffer.from(m.file.data), m.file.mime, IMAGE);
    }
    return { before, list, after: (await this.waiting(g.id)) - ids.length };
  }

  async save(uid: string, results: ReadResult[]) {
    const g = await this.group(uid);
    const asked = results.flatMap((r) => Number(/^\[?m(\d+)\]?$/.exec(r.ref.trim())?.[1] ?? NaN)).filter((n) => Number.isSafeInteger(n) && n < 2 ** 31);
    // ما قُرئ أو راجعه المستخدم في هذه الأثناء لا يُكتب فوقه
    const rows = await this.prisma.waGroupMessage.findMany({ where: { id: { in: asked }, groupId: g.id, ...WAITING, readStatus: { in: ['PENDING', 'FAILED'] } }, select: { id: true, sentAt: true } });
    if (!rows.length) throw new BadRequestException('لا توجد رسائل تنتظر القراءة بهذه الأرقام. اطلب الرسائل من جديد');
    await this.reading.apply(await this.reading.context(g, g.warehouse?.name ?? null), rows, results);
    const review = await this.prisma.waGroupMessage.findMany({ where: { id: { in: rows.map((r) => r.id) }, readStatus: 'UNCLEAR' }, select: { id: true, question: true } });
    return {
      saved: rows.length, skipped: results.length - rows.length, needsReview: review.map((r) => ({ ref: `m${r.id}`, question: r.question })),
      days: [...new Set(rows.map((r) => localDayOf(r.sentAt)))].sort(), unreadLeft: await this.waiting(g.id),
    };
  }

  async daySummary(uid: string, day: string, text: string) {
    const g = await this.group(uid);
    await this.prisma.waDigest.upsert({ where: { groupId_day: { groupId: g.id, day } }, create: { groupId: g.id, day, text }, update: { text } });
  }
}
