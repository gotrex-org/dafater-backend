import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { DeleteRequestsService } from './delete-requests.service';
export declare const NoDeleteApproval: () => import("@nestjs/common").CustomDecorator<string>;
export declare class DeleteApprovalInterceptor implements NestInterceptor {
    private service;
    private reflector;
    constructor(service: DeleteRequestsService, reflector: Reflector);
    intercept(ctx: ExecutionContext, next: CallHandler): Observable<any>;
}
