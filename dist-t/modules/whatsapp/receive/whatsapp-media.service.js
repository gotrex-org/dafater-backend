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
exports.WhatsAppMediaService = exports.RETRY_DELAYS = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
const whatsapp_config_1 = require("../whatsapp.config");
const TICK_MS = 30_000;
const TIMEOUT_MS = 60_000;
const MAX_BYTES = 25 * 1024 * 1024;
const PARALLEL = 3;
const MIN = 60_000;
exports.RETRY_DELAYS = [MIN / 2, 2 * MIN, 10 * MIN, 60 * MIN, 3 * 60 * MIN, 12 * 60 * MIN, 24 * 60 * MIN, 48 * 60 * MIN];
class TooLarge extends Error {
}
let WhatsAppMediaService = class WhatsAppMediaService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger('WhatsAppMedia');
        this.running = false;
        this.again = false;
    }
    onModuleInit() {
        this.timer = setInterval(() => this.kick(), TICK_MS);
        this.timer.unref();
    }
    onModuleDestroy() {
        clearInterval(this.timer);
    }
    kick() {
        if (!(0, whatsapp_config_1.isWhatsAppConfigured)())
            return;
        if (this.running) {
            this.again = true;
            return;
        }
        this.running = true;
        void this.drain()
            .catch((e) => this.logger.error(`download loop failed: ${e?.code ?? e?.name}`))
            .finally(() => {
            this.running = false;
            if (this.again) {
                this.again = false;
                this.kick();
            }
        });
    }
    async drain() {
        for (;;) {
            const due = await this.prisma.whatsAppMessage.findMany({
                where: { mediaStatus: 'PENDING', mediaNextAt: { lte: new Date() } },
                orderBy: { mediaNextAt: 'asc' }, take: PARALLEL,
                select: { id: true, mediaId: true, mediaAttempts: true },
            });
            if (!due.length)
                return;
            await Promise.all(due.map((m) => this.download(m)));
        }
    }
    async download(m) {
        try {
            const { data, mime } = await this.fetchFile(m.mediaId);
            await this.prisma.$transaction([
                this.prisma.whatsAppFile.upsert({
                    where: { messageId: m.id }, create: { messageId: m.id, data, size: data.length }, update: { data, size: data.length },
                }),
                this.prisma.whatsAppMessage.update({
                    where: { id: m.id },
                    data: { mediaStatus: 'READY', mediaNextAt: null, mediaError: null, mediaAttempts: m.mediaAttempts + 1, ...(mime ? { mediaMime: mime } : {}) },
                }),
            ]);
        }
        catch (e) {
            const attempts = m.mediaAttempts + 1;
            const wait = e instanceof TooLarge ? undefined : exports.RETRY_DELAYS[attempts - 1];
            const reason = String(e?.message ?? 'error').slice(0, 200);
            this.logger.warn(`message ${m.id}: attempt ${attempts} failed (${reason})${wait ? '' : ', giving up'}`);
            await this.prisma.whatsAppMessage.update({
                where: { id: m.id },
                data: {
                    mediaAttempts: attempts, mediaError: reason,
                    mediaStatus: wait ? 'PENDING' : 'FAILED', mediaNextAt: wait ? new Date(Date.now() + wait) : null,
                },
            });
        }
    }
    async fetchFile(mediaId) {
        const { accessToken, graphUrl } = (0, whatsapp_config_1.whatsappConfig)();
        const get = async (url, step) => {
            const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(TIMEOUT_MS) })
                .catch((e) => { throw new Error(`${step}: ${e?.name === 'TimeoutError' ? 'timeout' : 'network error'}`); });
            if (!res.ok)
                throw new Error(`${step}: HTTP ${res.status}`);
            return res;
        };
        const info = await (await get(`${graphUrl}/${encodeURIComponent(mediaId)}`, 'media info')).json();
        if (Number(info?.file_size) > MAX_BYTES)
            throw new TooLarge('file too large');
        if (typeof info?.url !== 'string')
            throw new Error('media info: no url');
        const res = await get(info.url, 'media file');
        if (Number(res.headers.get('content-length')) > MAX_BYTES)
            throw new TooLarge('file too large');
        const data = Buffer.from(await res.arrayBuffer());
        if (!data.length)
            throw new Error('media file: empty');
        if (data.length > MAX_BYTES)
            throw new TooLarge('file too large');
        return { data, mime: typeof info.mime_type === 'string' ? info.mime_type : null };
    }
};
exports.WhatsAppMediaService = WhatsAppMediaService;
exports.WhatsAppMediaService = WhatsAppMediaService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WhatsAppMediaService);
//# sourceMappingURL=whatsapp-media.service.js.map