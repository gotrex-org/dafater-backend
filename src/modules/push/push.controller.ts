import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SubscribeDto, UnsubscribeDto } from './dto/push.dto';
import { PushService } from './push.service';

// لأي مستخدم مسجل دخوله: يفعّل جهازه هو. ما يصله تحدده User.notifyTreasuryIds.
@Controller('push')
export class PushController {
  constructor(private service: PushService) {}

  @Get('key')
  key() {
    return this.service.publicKey();
  }

  @Post('subscribe')
  subscribe(@Body() dto: SubscribeDto, @CurrentUser() user: any, @Headers('user-agent') ua?: string) {
    return this.service.subscribe(user.intId, dto, ua);
  }

  @Post('unsubscribe')
  unsubscribe(@Body() dto: UnsubscribeDto, @CurrentUser() user: any) {
    return this.service.unsubscribe(user.intId, dto.endpoint);
  }
}
