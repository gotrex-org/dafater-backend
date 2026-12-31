import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { EntriesService } from './entries.service';

/** شاشة التأكيد. بدخول الموقع العادي فقط: JwtAuthGuard العام يرفض تصريح Claude. لا تضف @Public هنا. */
@Controller('claude-entries')
export class EntriesController {
  constructor(private service: EntriesService) {}

  @Get(':uid')
  view(@Param('uid') uid: string, @CurrentUser() user: any) {
    return this.service.view(uid, user);
  }

  @Post(':uid/confirm')
  @HttpCode(200)
  confirm(@Param('uid') uid: string, @CurrentUser() user: any) {
    return this.service.confirm(uid, user);
  }

  @Post(':uid/cancel')
  @HttpCode(200)
  cancel(@Param('uid') uid: string, @CurrentUser() user: any) {
    return this.service.cancel(uid, user);
  }
}
