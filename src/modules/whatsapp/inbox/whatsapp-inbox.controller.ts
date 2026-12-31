import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { PrimaryGuard } from '../../../auth/guards/primary.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { isWhatsAppConfigured } from '../whatsapp.config';
import { WhatsAppGuard } from '../whatsapp.guard';
import { CreateSectionDto, CreateSenderDto, MessagesQueryDto, SetSectionDto, SetStatusDto, UpdateSectionDto, UpdateSenderDto } from './whatsapp.dto';
import { WhatsAppInboxService } from './whatsapp-inbox.service';
import { WhatsAppReaderService } from './whatsapp-reader.service';
import { WhatsAppSectionsService } from './whatsapp-sections.service';

// ما يعرضه المتصفح داخل الصفحة. أي نوع آخر (HTML، SVG…) ينزل كملف فقط
const INLINE = /^(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/[\w.+-]+)$/;

@Controller('whatsapp')
@UseGuards(WhatsAppGuard)
export class WhatsAppInboxController {
  constructor(private reader: WhatsAppReaderService, private inbox: WhatsAppInboxService, private sections: WhatsAppSectionsService) {}

  @Get('status')
  status() {
    return { configured: isWhatsAppConfigured() };
  }

  @Get('counts')
  counts(@CurrentUser() user: any) {
    return this.reader.counts(!!user.isPrimary);
  }

  @Get('messages')
  messages(@Query() q: MessagesQueryDto, @CurrentUser() user: any) {
    if (q.blocked && !user.isPrimary) throw new ForbiddenException('هذا القسم خاص بالمالك فقط');
    return this.reader.list({ ...q, blocked: q.blocked === 'true' });
  }

  @Patch('messages/:id/status')
  setStatus(@Param('id') id: string, @Body() dto: SetStatusDto, @CurrentUser() user: any) {
    return this.inbox.setStatus(id, dto.status, user);
  }

  @Patch('messages/:id/section')
  @UseGuards(PrimaryGuard)
  setSection(@Param('id') id: string, @Body() dto: SetSectionDto) {
    return this.inbox.setSection(id, dto.sectionId);
  }

  // صفحة واحدة تطلب صوراً كثيرة، فلا تدخل في حد الطلبات العام
  @SkipThrottle()
  @Get('messages/:id/media')
  async media(@Param('id') id: string, @CurrentUser() user: any, @Res() res: Response) {
    const { data, mime, name } = await this.inbox.file(id, user);
    const type = (mime ?? '').split(';')[0].trim().toLowerCase();
    const inline = INLINE.test(type);
    res.set({
      'Content-Type': inline ? type : 'application/octet-stream',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name ?? 'file')}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    res.end(data);
  }

  @Post('messages/:id/media/retry')
  retry(@Param('id') id: string, @CurrentUser() user: any) {
    return this.inbox.retryFile(id, user);
  }

  @Get('sections')
  listSections(@CurrentUser() user: any) {
    return this.sections.list(!!user.isPrimary);
  }

  @Post('sections')
  @UseGuards(PrimaryGuard)
  createSection(@Body() dto: CreateSectionDto) {
    return this.sections.create(dto);
  }

  @Patch('sections/:id')
  @UseGuards(PrimaryGuard)
  updateSection(@Param('id') id: string, @Body() dto: UpdateSectionDto) {
    return this.sections.update(id, dto);
  }

  @Get('senders')
  senders() {
    return this.inbox.senders();
  }

  @Post('senders')
  @UseGuards(PrimaryGuard)
  createSender(@Body() dto: CreateSenderDto) {
    return this.inbox.createSender(dto);
  }

  @Patch('senders/:id')
  @UseGuards(PrimaryGuard)
  updateSender(@Param('id') id: string, @Body() dto: UpdateSenderDto) {
    return this.inbox.updateSender(id, dto);
  }
}
