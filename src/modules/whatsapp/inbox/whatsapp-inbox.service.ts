import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { normalizePhone } from '../phone';
import { WhatsAppMediaService } from '../receive/whatsapp-media.service';
import type { CreateSenderDto, Status, UpdateSenderDto } from './whatsapp.dto';

const SENDER = {
  uid: true, name: true, phone: true, active: true, warehouse: { select: { uid: true, name: true } },
  sections: { where: { active: true }, select: { uid: true, name: true }, orderBy: { id: 'asc' } },
} as const;
// للاستخدام الداخلي بعد الحفظ
const SAVED = { ...SENDER, id: true, waUserId: true } as const;

type Viewer = { intId: number; isPrimary: boolean };

@Injectable()
export class WhatsAppInboxService {
  constructor(private prisma: PrismaService, private media: WhatsAppMediaService) {}

  /** رسالة من رقم غير مسموح لا تُفتح إلا للمالك */
  private visible(uid: string, user: Viewer) {
    return { uid, ...(user.isPrimary ? {} : { allowed: true }) };
  }

  async setStatus(uid: string, status: Status, user: Viewer) {
    const { count } = await this.prisma.whatsAppMessage.updateMany({
      where: this.visible(uid, user),
      data: status === 'NEW' ? { status, reviewedById: null, reviewedAt: null } : { status, reviewedById: user.intId, reviewedAt: new Date() },
    });
    if (!count) throw new NotFoundException('الرسالة غير موجودة');
    return { ok: true };
  }

  /** اختيار قسم لرسالة بدون قسم، أو نقلها إلى قسم آخر. */
  async setSection(uid: string, sectionUid: string) {
    const [section] = await this.activeSections([sectionUid]);
    const { count } = await this.prisma.whatsAppMessage.updateMany({ where: { uid, allowed: true }, data: { sectionId: section.id } });
    if (!count) throw new NotFoundException('الرسالة غير موجودة');
    return { ok: true };
  }

  async file(uid: string, user: Viewer) {
    const m = await this.prisma.whatsAppMessage.findFirst({
      where: { ...this.visible(uid, user), mediaStatus: 'READY' },
      select: { mediaMime: true, mediaName: true, file: { select: { data: true } } },
    });
    if (!m?.file) throw new NotFoundException('الملف غير متاح');
    return { data: m.file.data, mime: m.mediaMime, name: m.mediaName };
  }

  async retryFile(uid: string, user: Viewer) {
    const { count } = await this.prisma.whatsAppMessage.updateMany({
      where: { ...this.visible(uid, user), mediaStatus: { in: ['HELD', 'FAILED', 'PENDING'] } },
      data: { mediaStatus: 'PENDING', mediaAttempts: 0, mediaNextAt: new Date(), mediaError: null },
    });
    if (!count) throw new NotFoundException('الملف غير متاح');
    this.media.kick();
    return { ok: true };
  }

  senders() {
    return this.prisma.whatsAppSender.findMany({ select: SENDER, orderBy: [{ active: 'desc' }, { name: 'asc' }] });
  }

  async createSender(dto: CreateSenderDto) {
    const from = dto.messageId
      ? await this.prisma.whatsAppMessage.findUnique({ where: { uid: dto.messageId }, select: { phone: true, waUserId: true } })
      : null;
    const phone = from?.phone ?? (dto.phone?.trim() ? this.phone(dto.phone) : null);
    if (!phone && !from?.waUserId) throw new BadRequestException('اكتب رقم الهاتف');
    await this.assertFree(phone, from?.waUserId ?? null);
    const sections = await this.activeSections(dto.sectionIds);
    const sender = await this.prisma.whatsAppSender.create({
      data: { name: dto.name.trim(), phone, waUserId: from?.waUserId ?? null, warehouse: { connect: { uid: dto.warehouseId } }, sections: { connect: sections } },
      select: SAVED,
    });
    return this.adopt(sender);
  }

  async updateSender(uid: string, dto: UpdateSenderDto) {
    const old = await this.prisma.whatsAppSender.findUnique({ where: { uid } });
    if (!old) throw new NotFoundException('المرسل غير موجود');
    const phone = dto.phone?.trim() ? this.phone(dto.phone) : undefined;
    const moved = phone !== undefined && phone !== old.phone;
    if (moved) await this.assertFree(phone, null, old.id);
    const sections = dto.sectionIds ? await this.activeSections(dto.sectionIds) : undefined;
    const sender = await this.prisma.whatsAppSender.update({
      where: { uid },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        // المعرّف يخص صاحب الرقم القديم
        ...(moved ? { phone, ...(old.phone ? { waUserId: null } : {}) } : {}),
        ...(dto.warehouseId ? { warehouse: { connect: { uid: dto.warehouseId } } } : {}),
        ...(sections ? { sections: { set: sections } } : {}),
      },
      select: SAVED,
    });
    return this.adopt(sender);
  }

  private async activeSections(uids: string[]) {
    const wanted = [...new Set(uids)];
    const sections = await this.prisma.whatsAppSection.findMany({ where: { uid: { in: wanted }, active: true }, select: { id: true } });
    if (sections.length !== wanted.length) throw new BadRequestException('القسم غير موجود أو موقوف');
    return sections;
  }

  private phone(input: string) {
    const phone = normalizePhone(input);
    if (!phone) throw new BadRequestException('رقم الهاتف غير صحيح. اكتبه مثل 01012345678 أو بكود الدولة');
    return phone;
  }

  private async assertFree(phone: string | null, waUserId: string | null, exceptId?: number) {
    const or = [...(phone ? [{ phone }] : []), ...(waUserId ? [{ waUserId }] : [])];
    const taken = await this.prisma.whatsAppSender.findFirst({ where: { OR: or, id: { not: exceptId } }, select: { name: true } });
    if (taken) throw new BadRequestException(`هذا الرقم مسجل باسم «${taken.name}»`);
  }

  /**
   * رسائله التي وصلت قبل السماح له تنتقل إلى الوارد، وملفاتها تنزل. ولو له قسم واحد
   * فرسائله بدون قسم تدخل فيه. رسالة لها قسم لا تتحرك.
   */
  private async adopt({ id, waUserId, ...sender }: { id: number; waUserId: string | null; phone: string | null; active: boolean; sections: { uid: string }[] }) {
    if (sender.active) {
      const or = [...(sender.phone ? [{ phone: sender.phone }] : []), ...(waUserId ? [{ waUserId, phone: null }] : [])];
      const mine = { allowed: false, OR: or };
      await this.prisma.$transaction([
        this.prisma.whatsAppMessage.updateMany({ where: { ...mine, mediaStatus: 'HELD' }, data: { mediaStatus: 'PENDING', mediaNextAt: new Date() } }),
        this.prisma.whatsAppMessage.updateMany({ where: mine, data: { allowed: true, senderId: id } }),
      ]);
      this.media.kick();
    }
    if (sender.sections.length === 1) {
      const only = await this.prisma.whatsAppSection.findUniqueOrThrow({ where: { uid: sender.sections[0].uid }, select: { id: true } });
      await this.prisma.whatsAppMessage.updateMany({ where: { senderId: id, allowed: true, sectionId: null }, data: { sectionId: only.id } });
    }
    return sender;
  }
}
