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
exports.WhatsAppWebhookController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const public_decorator_1 = require("../../../common/decorators/public.decorator");
const whatsapp_config_1 = require("../whatsapp.config");
const webhook_payload_1 = require("./webhook-payload");
const whatsapp_ingest_service_1 = require("./whatsapp-ingest.service");
const whatsapp_media_service_1 = require("./whatsapp-media.service");
let WhatsAppWebhookController = class WhatsAppWebhookController {
    constructor(ingest, media) {
        this.ingest = ingest;
        this.media = media;
        this.logger = new common_1.Logger('WhatsAppWebhook');
    }
    verify(req, res) {
        const { verifyToken } = (0, whatsapp_config_1.whatsappConfig)();
        const q = req.query;
        if (!verifyToken || q['hub.mode'] !== 'subscribe' || !(0, webhook_payload_1.safeEqual)(String(q['hub.verify_token'] ?? ''), verifyToken)) {
            throw new common_1.ForbiddenException('رمز التحقق غير صحيح');
        }
        res.status(200).type('text/plain').send(String(q['hub.challenge'] ?? ''));
    }
    async receive(req, res) {
        if (!(0, whatsapp_config_1.isWhatsAppConfigured)())
            throw new common_1.ServiceUnavailableException('ربط واتساب غير مفعّل');
        if (!(0, webhook_payload_1.validSignature)(req.rawBody, req.headers['x-hub-signature-256'], (0, whatsapp_config_1.whatsappConfig)().appSecret)) {
            throw new common_1.ForbiddenException('توقيع الطلب غير صحيح');
        }
        try {
            await this.ingest.save((0, webhook_payload_1.parseWebhook)(req.body));
        }
        catch (e) {
            this.logger.error(`save failed: ${e?.code ?? e?.name ?? 'error'}`);
            throw new common_1.ServiceUnavailableException('تعذر حفظ الرسائل');
        }
        res.status(200).type('text/plain').send('OK');
        this.media.kick();
    }
};
exports.WhatsAppWebhookController = WhatsAppWebhookController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], WhatsAppWebhookController.prototype, "verify", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], WhatsAppWebhookController.prototype, "receive", null);
exports.WhatsAppWebhookController = WhatsAppWebhookController = __decorate([
    (0, public_decorator_1.Public)(),
    (0, throttler_1.SkipThrottle)(),
    (0, common_1.Controller)('whatsapp/webhook'),
    __metadata("design:paramtypes", [whatsapp_ingest_service_1.WhatsAppIngestService, whatsapp_media_service_1.WhatsAppMediaService])
], WhatsAppWebhookController);
//# sourceMappingURL=whatsapp-webhook.controller.js.map