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
exports.OauthService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const auth_user_1 = require("../../auth/auth-user");
const mcp_config_1 = require("./mcp.config");
const oauth_rules_1 = require("./oauth-rules");
const invalidGrant = () => new common_1.BadRequestException({ error: 'invalid_grant' });
let OauthService = class OauthService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async approve(dto, userId) {
        if (!(0, oauth_rules_1.redirectAllowed)(dto.redirectUri))
            throw new common_1.BadRequestException('رابط الربط غير صحيح. ابدأ الربط من Claude مرة أخرى');
        if (!await this.allowed(userId))
            throw new common_1.ForbiddenException('ربط Claude غير مفعّل لهذا الحساب');
        const code = (0, oauth_rules_1.secret)();
        await this.prisma.mcpCode.deleteMany({ where: { expiresAt: { lt: new Date() } } });
        await this.prisma.mcpCode.create({
            data: {
                hash: (0, oauth_rules_1.sha256)(code), userId, clientId: dto.clientId, redirectUri: dto.redirectUri,
                challenge: dto.codeChallenge, expiresAt: new Date(Date.now() + mcp_config_1.CODE_MS),
            },
        });
        const url = new URL(dto.redirectUri);
        url.searchParams.set('code', code);
        if (dto.state)
            url.searchParams.set('state', dto.state);
        return { redirect: url.toString() };
    }
    async token(body) {
        if (body?.grant_type === 'authorization_code')
            return this.fromCode(body);
        if (body?.grant_type === 'refresh_token')
            return this.refresh(body);
        throw new common_1.BadRequestException({ error: 'unsupported_grant_type' });
    }
    async fromCode(body) {
        const hash = (0, oauth_rules_1.sha256)(String(body.code ?? ''));
        const row = await this.prisma.mcpCode.findUnique({ where: { hash }, include: { user: true } });
        if (!row)
            throw invalidGrant();
        const claimed = await this.prisma.mcpCode.deleteMany({ where: { hash } });
        if (!claimed.count || row.expiresAt < new Date() || row.clientId !== body.client_id ||
            row.redirectUri !== body.redirect_uri || !(0, oauth_rules_1.pkceMatches)(body.code_verifier, row.challenge) || !await this.allowed(row.userId))
            throw invalidGrant();
        const t = this.issue();
        await this.prisma.mcpGrant.deleteMany({ where: { refreshExpiresAt: { lt: new Date() } } });
        await this.prisma.mcpGrant.create({
            data: { userId: row.userId, clientId: row.clientId, tokenVersion: row.user.tokenVersion, ...t.stored },
        });
        return t.response;
    }
    async refresh(body) {
        const refreshHash = (0, oauth_rules_1.sha256)(String(body.refresh_token ?? ''));
        const row = await this.prisma.mcpGrant.findUnique({ where: { refreshHash }, include: { user: true } });
        if (!row || row.clientId !== body.client_id || row.refreshExpiresAt < new Date()
            || row.tokenVersion !== row.user.tokenVersion || !await this.allowed(row.userId))
            throw invalidGrant();
        const t = this.issue();
        const swapped = await this.prisma.mcpGrant.updateMany({ where: { id: row.id, refreshHash }, data: t.stored });
        if (!swapped.count)
            throw invalidGrant();
        return t.response;
    }
    async userOf(accessToken) {
        const row = await this.prisma.mcpGrant.findUnique({
            where: { accessHash: (0, oauth_rules_1.sha256)(accessToken) }, include: { user: { include: auth_user_1.AUTH_USER_INCLUDE } },
        });
        if (!row || row.accessExpiresAt < new Date())
            return null;
        if (row.tokenVersion !== row.user.tokenVersion || !await this.allowed(row.userId))
            return null;
        return (0, auth_user_1.toAuthUser)(row.user);
    }
    async allowed(userId) {
        return (0, oauth_rules_1.mcpAllowed)(userId, await this.prisma.user.findMany({ select: { id: true, name: true, role: true } }));
    }
    issue() {
        const access = (0, oauth_rules_1.secret)();
        const refresh = (0, oauth_rules_1.secret)();
        const now = Date.now();
        return {
            stored: {
                accessHash: (0, oauth_rules_1.sha256)(access), accessExpiresAt: new Date(now + mcp_config_1.ACCESS_MS),
                refreshHash: (0, oauth_rules_1.sha256)(refresh), refreshExpiresAt: new Date(now + mcp_config_1.REFRESH_MS),
            },
            response: { access_token: access, token_type: 'Bearer', expires_in: mcp_config_1.ACCESS_MS / 1000, refresh_token: refresh, scope: 'dafater' },
        };
    }
};
exports.OauthService = OauthService;
exports.OauthService = OauthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], OauthService);
//# sourceMappingURL=oauth.service.js.map