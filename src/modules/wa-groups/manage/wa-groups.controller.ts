import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { NoDeleteApproval } from '../../delete-requests/delete-approval.interceptor';
import { WhatsAppGuard } from '../../whatsapp/whatsapp.guard';
import { WaLinkService } from '../link/wa-link.service';
import { GroupMessagesDto, LinkDto, NoteDto, PeriodDto, ReadingDto, RecordDto, SaveReadingDto, AddGroupDto, UpdateGroupDto } from './dto';
import { GroupsService } from './groups.service';
import { TeachService } from './teach.service';
import { WaLinkerGuard } from './wa-linker.guard';

const INLINE = /^(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/[\w.+-]+|application\/pdf)$/;

/** جروبات واتساب. الربط واختيار الجروبات للمالك ومن في wa-access.ts، والباقي لمن له «وارد واتساب». */
@Controller('wa-groups')
@UseGuards(WhatsAppGuard)
export class WaGroupsController {
  constructor(private link: WaLinkService, private groups: GroupsService, private teach: TeachService) {}

  @SkipThrottle() // الصفحة تسأل كل ثانيتين أثناء الربط
  @Get('link') status(@CurrentUser() user: any) { return this.link.status(user.linksWa); }
  @Post('link') @HttpCode(204) @UseGuards(WaLinkerGuard) start(@Body() dto: LinkDto) { return this.link.start(dto.phone); }
  @Post('link/cancel') @HttpCode(204) @UseGuards(WaLinkerGuard) cancel() { this.link.cancel(); }
  @Delete('link') @NoDeleteApproval() @HttpCode(204) @UseGuards(WaLinkerGuard) unlink() { return this.link.unlink(); }
  @Post('sync') @HttpCode(204) sync() { return this.link.sync(); }

  @Get('groups') list() { return this.groups.list(); }
  @Post('groups') @HttpCode(204) @UseGuards(WaLinkerGuard) add(@Body() dto: AddGroupDto) { return this.groups.add(dto.name); }
  @Delete('groups/:id') @NoDeleteApproval() @HttpCode(204) @UseGuards(WaLinkerGuard) remove(@Param('id') id: string) { return this.groups.remove(id); }
  @Patch('groups/:id') @HttpCode(204) update(@Param('id') id: string, @Body() dto: UpdateGroupDto) { return this.groups.update(id, dto); }
  @Get('groups/:id/summary') summary(@Param('id') id: string, @Query() q: PeriodDto) { return this.groups.summary(id, q); }
  @Get('groups/:id/messages') messages(@Param('id') id: string, @Query() q: GroupMessagesDto) { return this.groups.messages(id, q); }
  @Get('groups/:id/rules') rules(@Param('id') id: string) { return this.teach.rules(id); }
  @Post('groups/:id/rules') @HttpCode(204) note(@Param('id') id: string, @Body() dto: NoteDto) { return this.teach.note(id, dto.text); }
  @Delete('groups/:id/rules/:rule') @HttpCode(204) forget(@Param('id') id: string, @Param('rule') rule: string) { return this.teach.forget(id, rule); }
  @Post('groups/:id/reread') reread(@Param('id') id: string) { return this.teach.reread(id); }

  @Get('messages/:id') message(@Param('id') id: string) { return this.groups.message(id); }
  @Post('messages/:id/suggest') @HttpCode(200) suggest(@Param('id') id: string, @Body() dto: ReadingDto) { return this.teach.suggest(id, dto); }
  @Put('messages/:id/reading') save(@Param('id') id: string, @Body() dto: SaveReadingDto) { return this.teach.save(id, dto); }
  @Post('messages/:id/record') @HttpCode(204) record(@Param('id') id: string, @Body() dto: RecordDto) { return this.teach.record(id, dto); }
  @Delete('messages/:id/record') @HttpCode(204) unrecord(@Param('id') id: string) { return this.teach.unrecord(id); }

  @SkipThrottle()
  @Get('messages/:id/media')
  async media(@Param('id') id: string, @Res() res: Response) {
    const { data, mime, name } = await this.groups.file(id);
    const type = (mime ?? '').split(';')[0].trim().toLowerCase();
    const inline = INLINE.test(type);
    res.set({
      'Content-Type': inline ? type : 'application/octet-stream',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name ?? 'file')}`,
      'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
    });
    res.end(data);
  }
}
