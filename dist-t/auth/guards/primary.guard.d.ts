import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare class PrimaryGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
