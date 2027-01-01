import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { linksWa } from '../wa-access';

@Injectable()
export class WaLinkerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!linksWa(context.switchToHttp().getRequest().user)) throw new ForbiddenException('لا توجد صلاحية لربط واتساب');
    return true;
  }
}
