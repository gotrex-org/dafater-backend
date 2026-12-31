import { Controller, ForbiddenException, Get, Logger, Post, RawBodyRequest, Req, Res, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../../../common/decorators/public.decorator';
import { isWhatsAppConfigured, whatsappConfig } from '../whatsapp.config';
import { parseWebhook, safeEqual, validSignature } from './webhook-payload';
import { WhatsAppIngestService } from './whatsapp-ingest.service';
import { WhatsAppMediaService } from './whatsapp-media.service';

/**
 * استقبال واتساب من Meta. الرد بـ @Res مباشرة حتى لا يغيّره أي interceptor، والطلب يُقرأ
 * من req بدون DTO حتى لا يغيّره ValidationPipe.
 */
@Public()
@SkipThrottle()
@Controller('whatsapp/webhook')
export class WhatsAppWebhookController {
  private readonly logger = new Logger('WhatsAppWebhook');

  constructor(private ingest: WhatsAppIngestService, private media: WhatsAppMediaService) {}

  @Get()
  verify(@Req() req: Request, @Res() res: Response) {
    const { verifyToken } = whatsappConfig();
    const q = req.query;
    if (!verifyToken || q['hub.mode'] !== 'subscribe' || !safeEqual(String(q['hub.verify_token'] ?? ''), verifyToken)) {
      throw new ForbiddenException('رمز التحقق غير صحيح');
    }
    res.status(200).type('text/plain').send(String(q['hub.challenge'] ?? ''));
  }

  @Post()
  async receive(@Req() req: RawBodyRequest<Request>, @Res() res: Response) {
    if (!isWhatsAppConfigured()) throw new ServiceUnavailableException('ربط واتساب غير مفعّل');
    if (!validSignature(req.rawBody, req.headers['x-hub-signature-256'], whatsappConfig().appSecret)) {
      throw new ForbiddenException('توقيع الطلب غير صحيح');
    }
    try {
      await this.ingest.save(parseWebhook(req.body));
    } catch (e: any) {
      // بدون 200 تعيد Meta الإرسال. نص الرسائل لا يُكتب في الـ log
      this.logger.error(`save failed: ${e?.code ?? e?.name ?? 'error'}`);
      throw new ServiceUnavailableException('تعذر حفظ الرسائل');
    }
    res.status(200).type('text/plain').send('OK');
    this.media.kick();
  }
}
