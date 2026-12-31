import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

/** المالك، أو من أعطاه المالك صلاحية «وارد واتساب». المدير لا يدخل تلقائياً. */
@Injectable()
export class WhatsAppGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest();
    if (!user?.isPrimary && !user?.views?.includes('whatsapp')) throw new ForbiddenException('لا توجد صلاحية لوارد واتساب');
    return true;
  }
}
