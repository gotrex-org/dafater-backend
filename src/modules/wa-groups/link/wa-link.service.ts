import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../../prisma/prisma.service';
import { ReadingService, WAITING } from '../read/reading.service';
import { IngestService } from '../receive/ingest.service';
import { intlPhone } from '../text';
import { RealBrowser, type Session, type WaBrowser } from './wa-browser';

const MIN = 60_000;
export const SYNC_EVERY = 3 * 60 * MIN;
const RETRY_AFTER = 15 * MIN;
const FIRST_DAYS = 7;

type Phase = 'idle' | 'connecting' | 'qr' | 'syncing';
class Stop extends Error { constructor(readonly why: 'cancelled' | 'expired' | 'loggedOut' | 'slow' | 'phone') { super(why); } }

/** يفتح واتساب ويب كل 3 ساعات أو عند الطلب، يدخل الجروبات المكتوبة أسماؤها فقط، ينسخ رسائلها ويغلق. */
@Injectable()
export class WaLinkService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('WaGroups');
  /** الاختبارات تضع متصفحاً وهمياً */
  browser: WaBrowser = new RealBrowser();
  timing = { poll: 1000, qr: 4 * MIN, open: 2 * MIN, load: 6 * MIN, code: 45_000 };
  private timer?: ReturnType<typeof setInterval>;
  private phase: Phase = 'idle';
  private current: string | null = null;
  private qr: string | null = null;
  private code: string | null = null;
  private stopped = false;
  private again = false;

  constructor(private prisma: PrismaService, private ingest: IngestService, private reading: ReadingService) {}

  onModuleInit() {
    this.timer = setInterval(() => this.tick().catch((e) => this.logger.error(e?.message)), MIN);
    this.timer.unref();
  }

  onModuleDestroy() { clearInterval(this.timer); this.stopped = true; }

  private async tick() {
    const link = await this.row();
    if (link.linked && this.browser.configured && this.phase === 'idle' && (!link.nextSyncAt || link.nextSyncAt <= new Date())) this.background(false);
  }

  private async row() {
    const where = { id: 1 };
    const link = await this.prisma.waLink.findUnique({ where });
    if (link) return link;
    // أول فتح: طلبان معاً لا يتعارضان
    await this.prisma.waLink.createMany({ data: where, skipDuplicates: true });
    return this.prisma.waLink.findUniqueOrThrow({ where });
  }
  private save(data: Parameters<PrismaService['waLink']['update']>[0]['data']) { return this.prisma.waLink.update({ where: { id: 1 }, data }); }

  async status(linker: boolean) {
    const { linked, phone, lastSyncAt, nextSyncAt, lastError } = await this.row();
    return {
      linked, phone, lastSyncAt, nextSyncAt, lastError, phase: this.phase, group: this.current, browser: this.browser.configured,
      // من يستخدم الكود يربط رقمه، فلا يظهر لغير من له الربط
      qr: linker && this.qr ? await QRCode.toDataURL(this.qr, { margin: 1, width: 320 }) : null,
      code: linker ? this.code : null,
      waiting: await this.prisma.waGroupMessage.count({ where: { ...WAITING, readStatus: { in: ['PENDING', 'FAILED'] }, group: { active: true } } }),
      reader: this.reading.configured, readerError: this.reading.lastError, reading: this.reading.busy,
    };
  }

  /** برقم: كود يُكتب على الموبايل. بدونه: كود يُصوَّر. */
  async start(typed?: string) {
    const phone = typed?.trim() ? intlPhone(typed) : undefined;
    if (phone === null) throw new BadRequestException('رقم الموبايل غير صحيح');
    if (!this.browser.configured) throw new BadRequestException('المتصفح غير مجهّز على السيرفر');
    if ((await this.row()).linked) throw new BadRequestException('الرقم مربوط بالفعل');
    this.background(true, phone);
  }

  async sync() {
    if (!(await this.row()).linked) throw new BadRequestException('اربط واتساب أولاً');
    this.background(false);
  }

  /** بعد كتابة اسم جديد: يبحث عنه الآن، أو بعد انتهاء التحديث الجاري. */
  async search() {
    if (!(await this.row()).linked) return;
    if (this.phase === 'idle') this.background(false); else this.again = true;
  }

  cancel() { if (this.phase === 'qr' || this.phase === 'connecting') this.stopped = true; }

  /** ينسى الجلسة على السيرفر. الرسائل المحفوظة وما تعلمه الـ agent تبقى. */
  async unlink() {
    if (this.phase !== 'idle') throw new BadRequestException('التحديث يعمل الآن. حاول بعد دقيقة');
    await this.browser.forget();
    await this.save({ linked: false, phone: null, nextSyncAt: null, lastError: null });
  }

  private background(first: boolean, phone?: string) {
    if (this.phase !== 'idle') return;
    this.phase = 'connecting';
    this.stopped = false;
    void this.run(first, phone).catch((e) => this.logger.error(`واتساب: ${e?.message}`)).finally(() => {
      this.phase = 'idle'; this.qr = null; this.code = null; this.current = null;
      if (this.again) { this.again = false; void this.sync().catch(() => {}); }
    });
  }

  private async run(first: boolean, phone?: string) {
    let session: Session | undefined;
    try {
      if (first) await this.browser.forget(); // محاولة ربط لم تكتمل لا تُستكمل
      session = await this.browser.open();
      await this.enter(session, first, phone);
      this.phase = 'syncing'; this.qr = null; this.code = null;
      await this.save({ linked: true, lastError: null, phone: await session.phone() });
      const failed = await this.groups(session);
      const now = Date.now();
      await this.save({ lastSyncAt: new Date(now), nextSyncAt: new Date(now + (failed.length ? RETRY_AFTER : SYNC_EVERY)), lastError: failed.length ? `تعذرت قراءة: ${failed.join('، ')}. ستتم إعادة المحاولة` : null });
      this.reading.kick();
    } catch (e: any) {
      const why = e instanceof Stop ? e.why : 'failed';
      if (why === 'cancelled') return;
      if (why === 'expired') { await this.save({ lastError: phone ? 'لم يُكتب الكود على الموبايل. حاول مرة أخرى' : 'لم يتم مسح الكود. حاول مرة أخرى' }); return; }
      if (why === 'phone') { await this.save({ lastError: 'لم يرسل واتساب كود الربط. راجع الرقم، أو حاول بعد قليل' }); return; }
      if (why === 'loggedOut') { await this.save({ linked: false, nextSyncAt: null, lastError: 'تم فصل الرقم من واتساب. اربطه من جديد' }); return; }
      this.logger.error(`واتساب: ${e?.message}`);
      await this.save((await this.row()).linked
        ? { nextSyncAt: new Date(Date.now() + RETRY_AFTER), lastError: 'تعذر فتح واتساب ويب. ستتم إعادة المحاولة تلقائياً' }
        : { lastError: 'تعذر فتح واتساب ويب. حاول مرة أخرى' });
    } finally {
      await session?.close().catch(() => {});
      if (!(await this.row()).linked) await this.browser.forget().catch(() => {});
    }
  }

  /** ينتظر ظهور المحادثات. الكود يتجدد وحده كل فترة. */
  private async enter(session: Session, first: boolean, phone?: string) {
    const { poll, qr, open, load, code } = this.timing;
    const began = Date.now();
    let scanned = 0; // آخر مرة ظهر فيها الكود
    let asked = 0;
    let typed = 0; // متى كُتب الرقم
    for (;;) {
      if (this.stopped) throw new Stop('cancelled');
      const s = await session.state();
      if (s.at === 'in') return;
      if (first && phone && s.at === 'qr' && !typed) { await session.usePhone(phone); typed = Date.now(); continue; }
      if (typed && !scanned && s.at !== 'code' && Date.now() - typed > code) throw new Stop('phone');
      if (s.at === 'code') {
        scanned = Date.now(); this.code = s.code!; this.phase = 'qr';
        if (Date.now() - began > qr) throw new Stop('expired');
      } else if (s.at === 'qr' && !typed) {
        scanned = Date.now();
        if (first) { this.qr = s.qr!; this.phase = 'qr'; if (Date.now() - began > qr) throw new Stop('expired'); }
        else if (++asked > 8) throw new Stop('loggedOut'); // قد يظهر الكود لحظة أثناء الفتح
      } else if (this.phase === 'qr' && Date.now() - scanned > poll * 3) { this.phase = 'connecting'; this.qr = null; this.code = null; }
      if (s.at === 'waiting' && Date.now() - Math.max(began, scanned) > (first && scanned ? load : open)) throw new Stop('slow');
      await new Promise((r) => setTimeout(r, poll));
    }
  }

  /** يرجع أسماء ما تعذرت قراءته. جروب واحد لا يوقف الباقي. */
  private async groups(session: Session) {
    const failed: string[] = [];
    for (const g of await this.prisma.waGroup.findMany({ where: { active: true }, orderBy: { id: 'asc' } })) {
      if (this.stopped) break;
      this.current = g.name;
      const where = { id: g.id, name: g.name }; // غيّر المستخدم الاسم أثناء البحث: النتيجة للاسم القديم لا تُكتب
      try {
        const found = await session.find(g.name);
        await this.prisma.waGroup.updateMany({ where, data: { status: found.status, similar: found.status === 'NOT_FOUND' ? found.similar : [] } });
        if (found.status !== 'FOUND') continue;
        const from = g.readAt ? new Date(g.readAt.getTime() - 86_400_000) : new Date(Date.now() - FIRST_DAYS * 86_400_000);
        const began = new Date();
        await this.ingest.save(g.id, await session.read(from, await this.ingest.known(g.id)));
        await this.prisma.waGroup.updateMany({ where, data: { readAt: began } });
      } catch (e: any) { this.logger.error(`جروب ${g.id}: ${e?.message}`); failed.push(g.name); }
    }
    this.current = null;
    return failed;
  }
}
