import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { NotificationsQueryDto } from './dto/notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private service: NotificationsService) {}

  @Get()
  list(@Query() q: NotificationsQueryDto, @CurrentUser() user: any) {
    return this.service.list(user.intId, q);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: any) {
    return this.service.unreadCount(user.intId);
  }

  @Post('read-all')
  readAll(@CurrentUser() user: any) {
    return this.service.readAll(user.intId);
  }

  @Post(':id/read')
  read(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.setRead(user.intId, id, true);
  }

  @Post(':id/unread')
  unread(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.setRead(user.intId, id, false);
  }
}
