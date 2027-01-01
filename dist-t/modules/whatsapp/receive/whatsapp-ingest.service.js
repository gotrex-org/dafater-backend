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
exports.WhatsAppIngestService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
const whatsapp_config_1 = require("../whatsapp.config");
const known = (xs) => [...new Set(xs.filter((x) => !!x))];
let WhatsAppIngestService = class WhatsAppIngestService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger('WhatsAppIngest');
    }
    async save(incoming) {
        const { phoneNumberId } = (0, whatsapp_config_1.whatsappConfig)();
        const messages = incoming.filter((m) => m.phoneNumberId === phoneNumberId);
        if (messages.length < incoming.length)
            this.logger.warn(`ignored ${incoming.length - messages.length} message(s) for another phone number id`);
        if (!messages.length)
            return;
        const userIds = known(messages.map((m) => m.waUserId));
        const seen = userIds.length
            ? await this.prisma.whatsAppMessage.findMany({
                where: { waUserId: { in: userIds }, phone: { not: null } }, distinct: ['waUserId'], orderBy: { id: 'desc' }, select: { waUserId: true, phone: true },
            })
            : [];
        const phoneOf = (m) => m.phone ?? seen.find((s) => s.waUserId === m.waUserId)?.phone ?? null;
        const phones = known(messages.map(phoneOf));
        const senders = await this.prisma.whatsAppSender.findMany({
            where: { active: true, OR: [{ phone: { in: phones } }, { waUserId: { in: userIds } }] },
            select: { id: true, phone: true, waUserId: true, sections: { where: { active: true }, select: { id: true } } },
        });
        const senderOf = (m) => {
            const phone = phoneOf(m);
            return senders.find((s) => phone && s.phone === phone) ?? senders.find((s) => m.waUserId && s.waUserId === m.waUserId
                && (!phone || !s.phone));
        };
        await this.prisma.whatsAppMessage.createMany({
            skipDuplicates: true,
            data: messages.map((m) => {
                const sender = senderOf(m);
                return {
                    waMessageId: m.waMessageId, phone: phoneOf(m), waUserId: m.waUserId, profileName: m.profileName,
                    senderId: sender?.id ?? null, allowed: !!sender,
                    sectionId: sender?.sections.length === 1 ? sender.sections[0].id : null,
                    type: m.type, text: m.text, sentAt: m.sentAt, replyToWaId: m.replyToWaId, payload: m.payload,
                    mediaId: m.mediaId, mediaMime: m.mediaMime, mediaName: m.mediaName,
                    mediaStatus: !m.mediaId ? 'NONE' : sender ? 'PENDING' : 'HELD',
                    mediaNextAt: m.mediaId && sender ? new Date() : null,
                };
            }),
        });
        for (const s of senders) {
            const id = messages.find((m) => m.waUserId && m.phone && m.phone === s.phone)?.waUserId;
            if (id && id !== s.waUserId) {
                await this.prisma.whatsAppSender.update({ where: { id: s.id }, data: { waUserId: id } }).catch(() => undefined);
            }
        }
    }
};
exports.WhatsAppIngestService = WhatsAppIngestService;
exports.WhatsAppIngestService = WhatsAppIngestService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WhatsAppIngestService);
//# sourceMappingURL=whatsapp-ingest.service.js.map