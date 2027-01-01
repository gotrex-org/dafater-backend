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
exports.WhatsAppInboxController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const primary_guard_1 = require("../../../auth/guards/primary.guard");
const current_user_decorator_1 = require("../../../common/decorators/current-user.decorator");
const whatsapp_config_1 = require("../whatsapp.config");
const whatsapp_guard_1 = require("../whatsapp.guard");
const whatsapp_dto_1 = require("./whatsapp.dto");
const whatsapp_inbox_service_1 = require("./whatsapp-inbox.service");
const whatsapp_reader_service_1 = require("./whatsapp-reader.service");
const whatsapp_sections_service_1 = require("./whatsapp-sections.service");
const INLINE = /^(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/[\w.+-]+)$/;
let WhatsAppInboxController = class WhatsAppInboxController {
    constructor(reader, inbox, sections) {
        this.reader = reader;
        this.inbox = inbox;
        this.sections = sections;
    }
    status() {
        return { configured: (0, whatsapp_config_1.isWhatsAppConfigured)() };
    }
    counts(user) {
        return this.reader.counts(!!user.isPrimary);
    }
    messages(q, user) {
        if (q.blocked && !user.isPrimary)
            throw new common_1.ForbiddenException('هذا القسم خاص بالمالك فقط');
        return this.reader.list({ ...q, blocked: q.blocked === 'true' });
    }
    setStatus(id, dto, user) {
        return this.inbox.setStatus(id, dto.status, user);
    }
    setSection(id, dto) {
        return this.inbox.setSection(id, dto.sectionId);
    }
    async media(id, user, res) {
        const { data, mime, name } = await this.inbox.file(id, user);
        const type = (mime ?? '').split(';')[0].trim().toLowerCase();
        const inline = INLINE.test(type);
        res.set({
            'Content-Type': inline ? type : 'application/octet-stream',
            'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name ?? 'file')}`,
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, no-store',
        });
        res.end(data);
    }
    retry(id, user) {
        return this.inbox.retryFile(id, user);
    }
    listSections(user) {
        return this.sections.list(!!user.isPrimary);
    }
    createSection(dto) {
        return this.sections.create(dto);
    }
    updateSection(id, dto) {
        return this.sections.update(id, dto);
    }
    senders() {
        return this.inbox.senders();
    }
    createSender(dto) {
        return this.inbox.createSender(dto);
    }
    updateSender(id, dto) {
        return this.inbox.updateSender(id, dto);
    }
};
exports.WhatsAppInboxController = WhatsAppInboxController;
__decorate([
    (0, common_1.Get)('status'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "status", null);
__decorate([
    (0, common_1.Get)('counts'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "counts", null);
__decorate([
    (0, common_1.Get)('messages'),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [whatsapp_dto_1.MessagesQueryDto, Object]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "messages", null);
__decorate([
    (0, common_1.Patch)('messages/:id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, whatsapp_dto_1.SetStatusDto, Object]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "setStatus", null);
__decorate([
    (0, common_1.Patch)('messages/:id/section'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, whatsapp_dto_1.SetSectionDto]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "setSection", null);
__decorate([
    (0, throttler_1.SkipThrottle)(),
    (0, common_1.Get)('messages/:id/media'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], WhatsAppInboxController.prototype, "media", null);
__decorate([
    (0, common_1.Post)('messages/:id/media/retry'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "retry", null);
__decorate([
    (0, common_1.Get)('sections'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "listSections", null);
__decorate([
    (0, common_1.Post)('sections'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [whatsapp_dto_1.CreateSectionDto]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "createSection", null);
__decorate([
    (0, common_1.Patch)('sections/:id'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, whatsapp_dto_1.UpdateSectionDto]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "updateSection", null);
__decorate([
    (0, common_1.Get)('senders'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "senders", null);
__decorate([
    (0, common_1.Post)('senders'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [whatsapp_dto_1.CreateSenderDto]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "createSender", null);
__decorate([
    (0, common_1.Patch)('senders/:id'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, whatsapp_dto_1.UpdateSenderDto]),
    __metadata("design:returntype", void 0)
], WhatsAppInboxController.prototype, "updateSender", null);
exports.WhatsAppInboxController = WhatsAppInboxController = __decorate([
    (0, common_1.Controller)('whatsapp'),
    (0, common_1.UseGuards)(whatsapp_guard_1.WhatsAppGuard),
    __metadata("design:paramtypes", [whatsapp_reader_service_1.WhatsAppReaderService, whatsapp_inbox_service_1.WhatsAppInboxService, whatsapp_sections_service_1.WhatsAppSectionsService])
], WhatsAppInboxController);
//# sourceMappingURL=whatsapp-inbox.controller.js.map