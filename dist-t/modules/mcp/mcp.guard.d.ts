import { CanActivate, ExecutionContext } from '@nestjs/common';
import { OauthService } from './oauth.service';
export declare class McpGuard implements CanActivate {
    private oauth;
    private hits;
    constructor(oauth: OauthService);
    canActivate(ctx: ExecutionContext): Promise<boolean>;
    private limit;
}
