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
exports.JwtStrategy = void 0;
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const config_1 = require("@nestjs/config");
const passport_jwt_1 = require("passport-jwt");
const prisma_service_1 = require("../prisma/prisma.service");
const auth_user_1 = require("./auth-user");
const session_1 = require("./session");
let JwtStrategy = class JwtStrategy extends (0, passport_1.PassportStrategy)(passport_jwt_1.Strategy) {
    constructor(prisma, config) {
        super({
            jwtFromRequest: passport_jwt_1.ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: config.getOrThrow('JWT_SECRET'),
            algorithms: ['HS256'],
            issuer: config.get('JWT_ISSUER', 'dafater-api'),
            audience: config.get('JWT_AUDIENCE', 'dafater-app'),
        });
        this.prisma = prisma;
    }
    async validate(payload) {
        const user = await this.prisma.user.findUnique({
            where: { uid: payload.sub },
            include: auth_user_1.AUTH_USER_INCLUDE,
        });
        if (!user)
            throw new common_1.UnauthorizedException();
        if (payload.ver !== user.tokenVersion)
            throw new common_1.UnauthorizedException('انتهت صلاحية الجلسة');
        if (!payload.sid)
            throw new common_1.UnauthorizedException('انتهت صلاحية الجلسة');
        const session = await this.prisma.session.findUnique({ where: { id: payload.sid } });
        const now = Date.now();
        if (!session || session.userId !== user.id || session.revokedAt ||
            now - session.lastSeenAt.getTime() > session_1.SESSION_IDLE_MS ||
            now - session.createdAt.getTime() > session_1.SESSION_MAX_MS) {
            if (session && !session.revokedAt) {
                await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } }).catch(() => undefined);
            }
            throw new common_1.UnauthorizedException('انتهت صلاحية الجلسة');
        }
        if (now - session.lastSeenAt.getTime() > session_1.SESSION_TOUCH_MS) {
            await this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
        }
        return { sid: session.id, ...(0, auth_user_1.toAuthUser)(user) };
    }
};
exports.JwtStrategy = JwtStrategy;
exports.JwtStrategy = JwtStrategy = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], JwtStrategy);
//# sourceMappingURL=jwt.strategy.js.map