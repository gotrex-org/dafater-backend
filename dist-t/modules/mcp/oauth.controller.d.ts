import type { Response } from 'express';
import { ApproveDto } from './dto/mcp.dto';
import { OauthService } from './oauth.service';
export declare class OauthDiscoveryController {
    resource(): {
        resource: string;
        authorization_servers: string[];
        scopes_supported: string[];
        bearer_methods_supported: string[];
    };
    server(): {
        issuer: string;
        authorization_endpoint: string;
        token_endpoint: string;
        registration_endpoint: string;
        response_types_supported: string[];
        grant_types_supported: string[];
        code_challenge_methods_supported: string[];
        token_endpoint_auth_methods_supported: string[];
        scopes_supported: string[];
    };
}
export declare class OauthController {
    private service;
    constructor(service: OauthService);
    register(body: any): {
        client_id: `${string}-${string}-${string}-${string}-${string}`;
        client_id_issued_at: number;
        client_name: string;
        redirect_uris: string[];
        grant_types: string[];
        response_types: string[];
        token_endpoint_auth_method: string;
    };
    token(body: any, res: Response): Promise<void>;
    approve(dto: ApproveDto, user: any): Promise<{
        redirect: string;
    }>;
}
