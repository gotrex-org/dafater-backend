import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';

export interface TrackedRequest { id: number; userName?: string; userId?: number; start: number; end: number | null }

// طلبات لا تكتب حركات مالية
const SKIP = new Set(['auth', 'push', 'notifications', 'treasury-closings', 'assistant', 'whatsapp', 'mcp']);
const KEEP_MS = 5 * 60_000;

/** طلبات الكتابة الجارية والحديثة: منها نعرف مَن نفّذ الحركة ومتى انتهت عمليته. */
@Injectable()
export class RequestTracker {
  private items: TrackedRequest[] = [];
  private seq = 0;

  begin(userName?: string, now = Date.now(), userId?: number): TrackedRequest {
    this.items = this.items.filter((r) => r.end === null || now - r.end < KEEP_MS);
    const r: TrackedRequest = { id: ++this.seq, userName, userId, start: now, end: null };
    this.items.push(r);
    return r;
  }

  finish(r: TrackedRequest, now = Date.now()) {
    r.end = now;
  }

  /** الطلبات التي كانت جارية لحظة وقوع الحدث. */
  during(at: number): TrackedRequest[] {
    return this.items.filter((r) => r.start <= at && (r.end === null || r.end >= at));
  }
}

@Injectable()
export class RequestTrackerInterceptor implements NestInterceptor {
  constructor(private tracker: RequestTracker) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    const section = String(req.path ?? '').split('/').filter((s: string) => s && s !== 'api')[0];
    if (req.method === 'GET' || SKIP.has(section)) return next.handle();
    const r = this.tracker.begin(req.user?.name, Date.now(), req.user?.intId);
    return next.handle().pipe(finalize(() => this.tracker.finish(r)));
  }
}
