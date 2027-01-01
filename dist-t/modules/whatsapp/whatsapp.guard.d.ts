import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare class WhatsAppGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
