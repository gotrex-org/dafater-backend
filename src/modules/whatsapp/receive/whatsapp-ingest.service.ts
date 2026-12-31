import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { whatsappConfig } from '../whatsapp.config';
import type { IncomingMessage } from './webhook-payload';

const known = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))];

/** يحفظ الرسائل فقط. قراءتها في inbox/whatsapp-reader.service. */
@Injectable()
export class WhatsAppIngestService {
  private readonly logger = new Logger('WhatsAppIngest');

  constructor(private prisma: PrismaService) {}

  /** كل رسائل الطلب في أمر واحد: تُحفظ كلها أو يفشل الطلب فتعيده Meta. المكرر يُتجاهل. */
  async save(incoming: IncomingMessage[]) {
    const { phoneNumberId } = whatsappConfig();
    const messages = incoming.filter((m) => m.phoneNumberId === phoneNumberId);
    if (messages.length < incoming.length) this.logger.warn(`ignored ${incoming.length - messages.length} message(s) for another phone number id`);
    if (!messages.length) return;

    const userIds = known(messages.map((m) => m.waUserId));
    // رسالة بالمعرّف فقط: رقم صاحبه من رسائله السابقة
    const seen = userIds.length
      ? await this.prisma.whatsAppMessage.findMany({
        where: { waUserId: { in: userIds }, phone: { not: null } }, distinct: ['waUserId'], orderBy: { id: 'desc' }, select: { waUserId: true, phone: true },
      })
      : [];
    const phoneOf = (m: IncomingMessage) => m.phone ?? seen.find((s) => s.waUserId === m.waUserId)?.phone ?? null;
    const phones = known(messages.map(phoneOf));
    const senders = await this.prisma.whatsAppSender.findMany({
      where: { active: true, OR: [{ phone: { in: phones } }, { waUserId: { in: userIds } }] },
      select: { id: true, phone: true, waUserId: true, sections: { where: { active: true }, select: { id: true } } },
    });
    const senderOf = (m: IncomingMessage) => {
      const phone = phoneOf(m);
      return senders.find((s) => phone && s.phone === phone) ?? senders.find((s) => m.waUserId && s.waUserId === m.waUserId
        // المعرّف لا يغلب رقماً مكتوباً مختلفاً
        && (!phone || !s.phone));
    };

    await this.prisma.whatsAppMessage.createMany({
      skipDuplicates: true,
      data: messages.map((m) => {
        const sender = senderOf(m);
        return {
          waMessageId: m.waMessageId, phone: phoneOf(m), waUserId: m.waUserId, profileName: m.profileName,
          senderId: sender?.id ?? null, allowed: !!sender,
          // قسم واحد: تدخل فيه تلقائياً. أكثر: بدون قسم حتى يختار المالك
          sectionId: sender?.sections.length === 1 ? sender.sections[0].id : null,
          type: m.type, text: m.text, sentAt: m.sentAt, replyToWaId: m.replyToWaId, payload: m.payload,
          mediaId: m.mediaId, mediaMime: m.mediaMime, mediaName: m.mediaName,
          mediaStatus: !m.mediaId ? 'NONE' as const : sender ? 'PENDING' as const : 'HELD' as const,
          mediaNextAt: m.mediaId && sender ? new Date() : null,
        };
      }),
    });

    // المعرّف الثابت يُحفظ مع المرسل من أول رسالة برقمه. فشله لا يعيد الطلب
    for (const s of senders) {
      const id = messages.find((m) => m.waUserId && m.phone && m.phone === s.phone)?.waUserId;
      if (id && id !== s.waUserId) {
        await this.prisma.whatsAppSender.update({ where: { id: s.id }, data: { waUserId: id } }).catch(() => undefined);
      }
    }
  }
}
