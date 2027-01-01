"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OauthController = exports.OauthDiscoveryController = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const public_decorator_1 = require("../../common/decorators/public.decorator");
const mcp_dto_1 = require("./dto/mcp.dto");
const mcp_config_1 = require("./mcp.config");
const oauth_rules_1 = require("./oauth-rules");
const oauth_service_1 = require("./oauth.service");
let OauthDiscoveryController = class OauthDiscoveryController {
    resource() {
        return {
            resource: (0, mcp_config_1.resourceUrl)(),
            authorization_servers: [(0, mcp_config_1.publicUrl)()],
            scopes_supported: ['dafater'],
            bearer_methods_supported: ['header'],
        };
    }
    server() {
        const base = `${(0, mcp_config_1.publicUrl)()}/api/mcp/oauth`;
        return {
            issuer: (0, mcp_config_1.publicUrl)(),
            authorization_endpoint: `${(0, mcp_config_1.webUrl)()}/connect`,
            token_endpoint: `${base}/token`,
            registration_endpoint: `${base}/register`,
            response_types_supported: ['code'],
            grant_types_supported: ['authorization_code', 'refresh_token'],
            code_challenge_methods_supported: ['S256'],
            token_endpoint_auth_methods_supported: ['none'],
            scopes_supported: ['dafater'],
        };
    }
};
exports.OauthDiscoveryController = OauthDiscoveryController;
__decorate([
    (0, common_1.Get)(['oauth-protected-resource', 'oauth-protected-resource/api/mcp']),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OauthDiscoveryController.prototype, "resource", null);
__decorate([
    (0, common_1.Get)('oauth-authorization-server'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OauthDiscoveryController.prototype, "server", null);
exports.OauthDiscoveryController = OauthDiscoveryController = __decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Controller)('.well-known')
], OauthDiscoveryController);
let OauthController = class OauthController {
    constructor(service) {
        this.service = service;
    }
    register(body) {
        const uris = body?.redirect_uris;
        if (!Array.isArray(uris) || !uris.length || !uris.every(oauth_rules_1.redirectAllowed)) {
            throw new common_1.BadRequestException({ error: 'invalid_redirect_uri' });
        }
        return {
            client_id: (0, crypto_1.randomUUID)(),
            client_id_issued_at: Math.floor(Date.now() / 1000),
            client_name: 'Claude',
            redirect_uris: uris,
            grant_types: ['authorization_code', 'refresh_token'],
            response_types: ['code'],
            token_endpoint_auth_method: 'none',
        };
    }
    async token(body, res) {
        res.setHeader('Cache-Control', 'no-store');
        try {
            res.status(200).json(await this.service.token(body));
        }
        catch (e) {
            if (e instanceof common_1.HttpException)
                res.status(e.getStatus()).json(e.getResponse());
            else
                res.status(500).json({ error: 'server_error' });
        }
    }
    approve(dto, user) {
        return this.service.approve(dto, user.intId);
    }
};
exports.OauthController = OauthController;
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('register'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OauthController.prototype, "register", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('token'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], OauthController.prototype, "token", null);
__decorate([
    (0, common_1.Post)('approve'),
    (0, common_1.HttpCode)(200),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [mcp_dto_1.ApproveDto, Object]),
    __metadata("design:returntype", void 0)
], OauthController.prototype, "approve", null);
exports.OauthController = OauthController = __decorate([
    (0, common_1.Controller)('mcp/oauth'),
    __metadata("design:paramtypes", [oauth_service_1.OauthService])
], OauthController);
//# sourceMappingURL=oauth.controller.js.map