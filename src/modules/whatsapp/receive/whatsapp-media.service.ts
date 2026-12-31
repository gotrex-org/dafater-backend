import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { isWhatsAppConfigured, whatsappConfig } from '../whatsapp.config';

const TICK_MS = 30_000;
const TIMEOUT_MS = 60_000;
const MAX_BYTES = 25 * 1024 * 1024;
const PARALLEL = 3;
const MIN = 60_000;
/** الانتظار بعد كل محاولة فاشلة. رقم الملف عند Meta صالح 7 أيام، والمحاولات تنتهي قبلها. */
export const RETRY_DELAYS = [MIN / 2, 2 * MIN, 10 * MIN, 60 * MIN, 3 * 60 * MIN, 12 * 60 * MIN, 24 * 60 * MIN, 48 * 60 * MIN];

class TooLarge extends Error {}

/** ينزّل ملفات الرسائل بعد الرد على Meta. الحالة في الجدول، فإعادة التشغيل تكمل ما بقي. */
@Injectable()
export class WhatsAppMediaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('WhatsAppMedia');
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private again = false;

  constructor(private prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => this.kick(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** يبدأ التنزيل في الخلفية. لو يعمل الآن يعيد الفحص بعد أن ينتهي. */
  kick() {
    if (!isWhatsAppConfigured()) return;
    if (this.running) { this.again = true; return; }
    this.running = true;
    void this.drain()
      .catch((e) => this.logger.error(`download loop failed: ${e?.code ?? e?.name}`))
      .finally(() => {
        this.running = false;
        if (this.again) { this.again = false; this.kick(); }
      });
  }

  private async drain() {
    for (;;) {
      const due = await this.prisma.whatsAppMessage.findMany({
        where: { mediaStatus: 'PENDING', mediaNextAt: { lte: new Date() } },
        orderBy: { mediaNextAt: 'asc' }, take: PARALLEL,
        select: { id: true, mediaId: true, mediaAttempts: true },
      });
      if (!due.length) return;
      await Promise.all(due.map((m) => this.download(m)));
    }
  }

  private async download(m: { id: number; mediaId: string | null; mediaAttempts: number }) {
    try {
      const { data, mime } = await this.fetchFile(m.mediaId!);
      await this.prisma.$transaction([
        this.prisma.whatsAppFile.upsert({
          where: { messageId: m.id }, create: { messageId: m.id, data, size: data.length }, update: { data, size: data.length },
        }),
        this.prisma.whatsAppMessage.update({
          where: { id: m.id },
          data: { mediaStatus: 'READY', mediaNextAt: null, mediaError: null, mediaAttempts: m.mediaAttempts + 1, ...(mime ? { mediaMime: mime } : {}) },
        }),
      ]);
    } catch (e: any) {
      const attempts = m.mediaAttempts + 1;
      const wait = e instanceof TooLarge ? undefined : RETRY_DELAYS[attempts - 1];
      const reason = String(e?.message ?? 'error').slice(0, 200);
      this.logger.warn(`message ${m.id}: attempt ${attempts} failed (${reason})${wait ? '' : ', giving up'}`);
      await this.prisma.whatsAppMessage.update({
        where: { id: m.id },
        data: {
          mediaAttempts: attempts, mediaError: reason,
          mediaStatus: wait ? 'PENDING' : 'FAILED', mediaNextAt: wait ? new Date(Date.now() + wait) : null,
        },
      });
    }
  }

  /** رابط الملف صالح 5 دقائق، فيُطلب من جديد مع كل محاولة. الأخطاء بدون روابط ولا مفاتيح. */
  private async fetchFile(mediaId: string): Promise<{ data: Buffer; mime: string | null }> {
    const { accessToken, graphUrl } = whatsappConfig();
    const get = async (url: string, step: string) => {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(TIMEOUT_MS) })
        .catch((e) => { throw new Error(`${step}: ${e?.name === 'TimeoutError' ? 'timeout' : 'network error'}`); });
      if (!res.ok) throw new Error(`${step}: HTTP ${res.status}`);
      return res;
    };
    const info: any = await (await get(`${graphUrl}/${encodeURIComponent(mediaId)}`, 'media info')).json();
    if (Number(info?.file_size) > MAX_BYTES) throw new TooLarge('file too large');
    if (typeof info?.url !== 'string') throw new Error('media info: no url');
    const res = await get(info.url, 'media file');
    if (Number(res.headers.get('content-length')) > MAX_BYTES) throw new TooLarge('file too large');
    const data = Buffer.from(await res.arrayBuffer());
    if (!data.length) throw new Error('media file: empty');
    if (data.length > MAX_BYTES) throw new TooLarge('file too large');
    return { data, mime: typeof info.mime_type === 'string' ? info.mime_type : null };
  }
}
