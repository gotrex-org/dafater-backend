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
Object.defineProperty(exports, "__esModule", { value: true });
exports.McpGuard = void 0;
const common_1 = require("@nestjs/common");
const mcp_config_1 = require("./mcp.config");
const oauth_service_1 = require("./oauth.service");
const PER_MINUTE = 120;
let McpGuard = class McpGuard {
    constructor(oauth) {
        this.oauth = oauth;
        this.hits = new Map();
    }
    async canActivate(ctx) {
        const http = ctx.switchToHttp();
        const req = http.getRequest();
        const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
        const user = token ? await this.oauth.userOf(token) : null;
        if (!user) {
            http.getResponse().setHeader('WWW-Authenticate', `Bearer resource_metadata="${(0, mcp_config_1.publicUrl)()}/.well-known/oauth-protected-resource/api/mcp", scope="dafater"`);
            throw new common_1.UnauthorizedException();
        }
        this.limit(user.intId);
        req.user = user;
        return true;
    }
    limit(id, now = Date.now()) {
        const h = this.hits.get(id);
        if (!h || now - h.from > 60_000) {
            this.hits.set(id, { from: now, count: 1 });
            return;
        }
        if (++h.count > PER_MINUTE)
            throw new common_1.HttpException('عدد الطلبات كبير. انتظر دقيقة ثم حاول مرة أخرى', 429);
    }
};
exports.McpGuard = McpGuard;
exports.McpGuard = McpGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [oauth_service_1.OauthService])
], McpGuard);
//# sourceMappingURL=mcp.guard.js.map