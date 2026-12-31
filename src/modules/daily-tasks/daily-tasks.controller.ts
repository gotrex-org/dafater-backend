import { Controller, ForbiddenException, Get } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { DailyTasksService } from './daily-tasks.service';
import { LATE_AFTER_DAYS } from './late-clients';

/** «مهام معلقة». لمن في tasks-access.ts فقط، وكل قسم حسب صلاحية المستخدم في الـ service. */
@Controller('daily-tasks')
export class DailyTasksController {
  constructor(private service: DailyTasksService) {}

  @Get()
  list(@CurrentUser() user: any) {
    if (!user || user.role === 'CUSTOMER') throw new ForbiddenException('هذه اللوحة غير متاحة لحسابات العملاء');
    // رد بلا أقسام وليس خطأ، حتى لا تظهر رسالة لمن صفحته مفتوحة من قبل
    return user.seesTasks ? this.service.list(user) : { lateAfterDays: LATE_AFTER_DAYS };
  }
}
