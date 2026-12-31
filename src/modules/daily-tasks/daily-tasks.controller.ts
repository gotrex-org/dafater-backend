import { Controller, ForbiddenException, Get } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { DailyTasksService } from './daily-tasks.service';

/** «المطلوب منك اليوم». مفتوح لكل الموظفين، وكل قسم حسب صلاحية المستخدم في الـ service. */
@Controller('daily-tasks')
export class DailyTasksController {
  constructor(private service: DailyTasksService) {}

  @Get()
  list(@CurrentUser() user: any) {
    if (!user || user.role === 'CUSTOMER') throw new ForbiddenException('هذه اللوحة غير متاحة لحسابات العملاء');
    return this.service.list(user);
  }
}
