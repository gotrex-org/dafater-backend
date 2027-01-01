import { CallHandler, ExecutionContext, HttpStatus, Injectable, NestInterceptor, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, from } from 'rxjs';
import { DeleteRequestsService } from './delete-requests.service';

const NO_APPROVAL = 'noDeleteApproval';
/** مسار DELETE لا يمسح بيانات (إيقاف أو فصل)، فينفَّذ مباشرة بدون موافقة المالك. */
export const NoDeleteApproval = () => SetMetadata(NO_APPROVAL, true);

/**
 * أي حذف من غير المالك ما بيتنفذش: بيتحفظ طلب بمساره زي ما هو، والمالك يوافق أو يرفض.
 * بيشتغل بعد الـ guards، فصلاحية الحذف نفسها لازم تكون موجودة عشان الطلب يتسجل.
 */
@Injectable()
export class DeleteApprovalInterceptor implements NestInterceptor {
  constructor(private service: DeleteRequestsService, private reflector: Reflector) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const req = ctx.switchToHttp().getRequest();
    if (req.method !== 'DELETE' || !req.user || req.user.isPrimary || this.reflector.get(NO_APPROVAL, ctx.getHandler())) return next.handle();
    const res = ctx.switchToHttp().getResponse();
    res.status(HttpStatus.ACCEPTED);
    return from(this.service.request(String(req.originalUrl || req.url || ''), req.user.intId));
  }
}
