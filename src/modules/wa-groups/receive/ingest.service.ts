import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { ChatMessage } from './chat-message';

/** يحفظ ما نُسخ من الجروب. الرسالة المكررة لا تُضاف مرتين. */
@Injectable()
export class IngestService {
  constructor(private prisma: PrismaService) {}

  /** المحفوظ كاملاً، فلا يُنزّل ملفه مرة أخرى. */
  async known(groupId: number): Promise<Set<string>> {
    const rows = await this.prisma.waGroupMessage.findMany({ where: { groupId, mediaError: null }, orderBy: { id: 'desc' }, take: 2000, select: { waId: true } });
    return new Set(rows.map((r) => r.waId));
  }

  async save(groupId: number, list: ChatMessage[]) {
    for (const m of list) {
      const { count } = await this.prisma.waGroupMessage.createMany({
        skipDuplicates: true,
        data: { groupId, waId: m.waId, senderName: m.sender, fromMe: m.fromMe, type: m.type, text: m.text, sentAt: m.sentAt, revoked: m.revoked, mediaName: m.fileName },
      });
      const where = { groupId_waId: { groupId, waId: m.waId } };
      if (!count) await this.change(groupId, m);
      if (m.file) {
        const file = { data: m.file.data, size: m.file.data.length };
        await this.prisma.waGroupMessage.update({ where, data: { mediaMime: m.file.mime, mediaError: null, file: { upsert: { create: file, update: file } } } });
      } else if (count && m.fileError) await this.prisma.waGroupMessage.update({ where, data: { mediaError: m.fileError } });
    }
  }

  private async change(groupId: number, m: ChatMessage) {
    const old = await this.prisma.waGroupMessage.findUnique({
      where: { groupId_waId: { groupId, waId: m.waId } }, include: { movements: { select: { recordUid: true } } },
    });
    if (!old || old.revoked) return;
    const where = { id: old.id };
    if (m.revoked) { await this.prisma.waGroupMessage.update({ where, data: { revoked: true } }); return; }
    const newText = m.text !== null && m.text !== old.text;
    const newFile = !!m.file && !!old.mediaError;
    if (!newText && !newFile) return;
    // راجعها المستخدم أو سُجلت: قراءته تبقى، ويُطلب منه النظر في التعديل
    const mine = old.corrected || old.movements.some((x) => x.recordUid);
    if (mine && !newText) return;
    await this.prisma.waGroupMessage.update({
      where, data: { ...(newText && { text: m.text, edited: true }), ...(mine ? { readStatus: 'UNCLEAR', question: 'المرسل عدّل الرسالة بعد مراجعتها' } : { readStatus: 'PENDING', attempts: 0, question: null }) },
    });
  }
}
