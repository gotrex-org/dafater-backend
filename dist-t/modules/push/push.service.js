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
var PushService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PushService = void 0;
const common_1 = require("@nestjs/common");
const webpush = __importStar(require("web-push"));
const prisma_service_1 = require("../../prisma/prisma.service");
const SUBJECT = process.env.VAPID_SUBJECT || 'https://abo-shama.com';
let PushService = PushService_1 = class PushService {
    constructor(prisma) {
        this.prisma = prisma;
        this.log = new common_1.Logger(PushService_1.name);
    }
    async vapid() {
        if (this.keys)
            return this.keys;
        const found = await this.prisma.pushKey.findUnique({ where: { id: 1 } });
        if (!found) {
            await this.prisma.pushKey.createMany({ data: [{ id: 1, ...webpush.generateVAPIDKeys() }], skipDuplicates: true });
        }
        const row = found ?? (await this.prisma.pushKey.findUniqueOrThrow({ where: { id: 1 } }));
        return (this.keys = { publicKey: row.publicKey, privateKey: row.privateKey });
    }
    async publicKey() {
        return { key: (await this.vapid()).publicKey };
    }
    async subscribe(userId, dto, userAgent) {
        const data = {
            userId, p256dh: dto.keys.p256dh, auth: dto.keys.auth, userAgent: userAgent?.slice(0, 300) ?? null,
        };
        const sub = await this.prisma.pushSubscription.upsert({
            where: { endpoint: dto.endpoint }, create: { endpoint: dto.endpoint, ...data }, update: data,
        });
        if (dto.confirm) {
            await this.send(sub, { title: 'دفاتر', body: 'تم تفعيل الإشعارات على هذا الجهاز' });
        }
        return { ok: true };
    }
    async unsubscribe(userId, endpoint) {
        await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
        return { ok: true };
    }
    async deliver(user, message, url) {
        const saved = await this.prisma.notification.create({ data: { userId: user.id, ...message, url }, select: { uid: true } });
        const link = `${url}${url.includes('?') ? '&' : '?'}n=${saved.uid}`;
        await Promise.all(user.pushSubscriptions.map((s) => this.send(s, { ...message, url: link })));
    }
    async send(sub, message) {
        const { publicKey, privateKey } = await this.vapid();
        for (let attempt = 1;; attempt++) {
            try {
                await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(message), { TTL: 24 * 3600, urgency: 'high', timeout: 10_000, vapidDetails: { subject: SUBJECT, publicKey, privateKey } });
                return true;
            }
            catch (e) {
                const status = e?.statusCode;
                if (status === 404 || status === 410) {
                    await this.prisma.pushSubscription.deleteMany({ where: { id: sub.id } });
                    return false;
                }
                const retry = status === undefined || status === 429 || status >= 500;
                if (!retry || attempt >= 3) {
                    this.log.warn(`push failed (subscription ${sub.id}): ${status ?? e?.code ?? e?.message}`);
                    return false;
                }
                await new Promise((r) => setTimeout(r, attempt * 1000));
            }
        }
    }
};
exports.PushService = PushService;
exports.PushService = PushService = PushService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PushService);
//# sourceMappingURL=push.service.js.map