"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const tasks_access_1 = require("../modules/daily-tasks/tasks-access");
const wa_access_1 = require("../modules/wa-groups/wa-access");
const bcrypt = __importStar(require("bcryptjs"));
const prisma_service_1 = require("../prisma/prisma.service");
const session_1 = require("./session");
let AuthService = class AuthService {
    constructor(prisma, jwt) {
        this.prisma = prisma;
        this.jwt = jwt;
    }
    async heartbeat(uid) {
        await this.prisma.user.update({ where: { uid }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
        return { ok: true };
    }
    async staffNames() {
        const list = await this.prisma.user.findMany({ where: { role: 'STAFF' }, orderBy: { id: 'asc' }, select: { name: true } });
        return list.map((u) => u.name);
    }
    async listLoginUsers() {
        const users = await this.prisma.user.findMany({
            select: { uid: true, name: true, admin: true },
            orderBy: { createdAt: 'asc' },
        });
        return users;
    }
    async logout(sid) {
        if (sid)
            await this.prisma.session.updateMany({ where: { id: sid, revokedAt: null }, data: { revokedAt: new Date() } });
        return { ok: true };
    }
    async login(dto, userAgent) {
        const user = await this.prisma.user.findUnique({
            where: { username: dto.username },
            include: { party: { select: { uid: true, name: true } }, partner: { select: { id: true } } },
        });
        const ok = user && await bcrypt.compare(dto.password, user.pinHash);
        if (!user || !ok)
            throw new common_1.UnauthorizedException('اسم المستخدم أو كلمة المرور غير صحيحة');
        await this.prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
        const session = await this.prisma.session.create({
            data: { userId: user.id, userAgent: userAgent?.slice(0, 300) ?? null },
        });
        const token = await this.jwt.signAsync({ sub: user.uid, name: user.name, admin: user.admin, ver: user.tokenVersion, role: user.role, sid: session.id }, { expiresIn: Math.floor(session_1.SESSION_MAX_MS / 1000) });
        return {
            token,
            user: {
                id: user.uid,
                name: user.name,
                admin: user.admin,
                isPrimary: user.isPrimary,
                views: user.views,
                ledgerPartyIds: user.ledgerPartyIds ?? [],
                treasuryIds: user.treasuryIds ?? [],
                notifyTreasuryIds: user.notifyTreasuryIds ?? [],
                closeTreasuryIds: user.closeTreasuryIds ?? [],
                role: user.role,
                settlementLinked: !!user.partner,
                seesTasks: (0, tasks_access_1.seesTasks)(user),
                linksWa: (0, wa_access_1.linksWa)(user),
                ...(user.party ? { partyId: user.party.uid, partyName: user.party.name } : {}),
            },
        };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService])
], AuthService);
//# sourceMappingURL=auth.service.js.map