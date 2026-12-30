import { Injectable, Logger } from '@nestjs/common';
import * as webpush from 'web-push';
import { PrismaService } from '../../prisma/prisma.service';
import { SubscribeDto } from './dto/push.dto';

export interface PushMessage { title: string; body: string; url?: string }
interface Target { id: number; endpoint: string; p256dh: string; auth: string }

const SUBJECT = process.env.VAPID_SUBJECT || 'https://abo-shama.com';

@Injectable()
export class PushService {
  private readonly log = new Logger(PushService.name);
  private keys?: { publicKey: string; privateKey: string };

  constructor(private prisma: PrismaService) {}

  private async vapid() {
    if (this.keys) return this.keys;
    const found = await this.prisma.pushKey.findUnique({ where: { id: 1 } });
    if (!found) {
      await this.prisma.pushKey.createMany({ data: [{ id: 1, ...webpush.generateVAPIDKeys() }], skipDuplicates: true });
    }
    // القراءة من جديد: لو نسختان بدأتا معاً، المحفوظ هو المرجع
    const row = found ?? (await this.prisma.pushKey.findUniqueOrThrow({ where: { id: 1 } }));
    return (this.keys = { publicKey: row.publicKey, privateKey: row.privateKey });
  }

  async publicKey() {
    return { key: (await this.vapid()).publicKey };
  }

  async subscribe(userId: number, dto: SubscribeDto, userAgent?: string) {
    const data = {
      userId, p256dh: dto.keys.p256dh, auth: dto.keys.auth, userAgent: userAgent?.slice(0, 300) ?? null,
    };
    // نفس الجهاز بحساب آخر: الإشعارات تنتقل لآخر حساب فعّلها
    const sub = await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint }, create: { endpoint: dto.endpoint, ...data }, update: data,
    });
    if (dto.confirm) {
      await this.send(sub, { title: 'دفاتر', body: 'تم تفعيل الإشعارات على هذا الجهاز' });
    }
    return { ok: true };
  }

  async unsubscribe(userId: number, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { ok: true };
  }

  /** يُحفظ للجرس حتى لو لم يفعّل أي جهاز. رقمه في الرابط ليُعلَّم مقروءاً عند فتحه من الموبايل. */
  async deliver(user: { id: number; pushSubscriptions: Target[] }, message: { title: string; body: string }, url: string) {
    const saved = await this.prisma.notification.create({ data: { userId: user.id, ...message, url }, select: { uid: true } });
    const link = `${url}${url.includes('?') ? '&' : '?'}n=${saved.uid}`;
    await Promise.all(user.pushSubscriptions.map((s) => this.send(s, { ...message, url: link })));
  }

  async send(sub: Target, message: PushMessage): Promise<boolean> {
    const { publicKey, privateKey } = await this.vapid();
    for (let attempt = 1; ; attempt++) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(message),
          { TTL: 24 * 3600, urgency: 'high', timeout: 10_000, vapidDetails: { subject: SUBJECT, publicKey, privateKey } },
        );
        return true;
      } catch (e: any) {
        const status: number | undefined = e?.statusCode;
        if (status === 404 || status === 410) {
          // الجهاز ألغى الإذن أو مسح بيانات المتصفح
          await this.prisma.pushSubscription.deleteMany({ where: { id: sub.id } });
          return false;
        }
        const retry = status === undefined || status === 429 || status >= 500;
        if (!retry || attempt >= 3) {
          this.log.warn(`push failed (subscription ${sub.id}): ${status ?? e?.code ?? e?.message}`);
          return false;
        }
        await new Promise((r) => setTimeout(r, attempt * 1000));
      }
    }
  }
}
