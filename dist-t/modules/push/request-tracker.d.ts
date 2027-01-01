import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
export interface TrackedRequest {
    id: number;
    userName?: string;
    userId?: number;
    start: number;
    end: number | null;
}
export declare class RequestTracker {
    private items;
    private seq;
    begin(userName?: string, now?: number, userId?: number): TrackedRequest;
    finish(r: TrackedRequest, now?: number): void;
    during(at: number): TrackedRequest[];
}
export declare class RequestTrackerInterceptor implements NestInterceptor {
    private tracker;
    constructor(tracker: RequestTracker);
    intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown>;
}
