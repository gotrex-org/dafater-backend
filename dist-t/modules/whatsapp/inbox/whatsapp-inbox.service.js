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
exports.WhatsAppInboxService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
const phone_1 = require("../phone");
const whatsapp_media_service_1 = require("../receive/whatsapp-media.service");
const SENDER = {
    uid: true, name: true, phone: true, active: true, warehouse: { select: { uid: true, name: true } },
    sections: { where: { active: true }, select: { uid: true, name: true }, orderBy: { id: 'asc' } },
};
const SAVED = { ...SENDER, id: true, waUserId: true };
let WhatsAppInboxService = class WhatsAppInboxService {
    constructor(prisma, media) {
        this.prisma = prisma;
        this.media = media;
    }
    visible(uid, user) {
        return { uid, ...(user.isPrimary ? {} : { allowed: true }) };
    }
    async setStatus(uid, status, user) {
        const { count } = await this.prisma.whatsAppMessage.updateMany({
            where: this.visible(uid, user),
            data: status === 'NEW' ? { status, reviewedById: null, reviewedAt: null } : { status, reviewedById: user.intId, reviewedAt: new Date() },
        });
        if (!count)
            throw new common_1.NotFoundException('الرسالة غير موجودة');
        return { ok: true };
    }
    async setSection(uid, sectionUid) {
        const [section] = await this.activeSections([sectionUid]);
        const { count } = await this.prisma.whatsAppMessage.updateMany({ where: { uid, allowed: true }, data: { sectionId: section.id } });
        if (!count)
            throw new common_1.NotFoundException('الرسالة غير موجودة');
        return { ok: true };
    }
    async file(uid, user) {
        const m = await this.prisma.whatsAppMessage.findFirst({
            where: { ...this.visible(uid, user), mediaStatus: 'READY' },
            select: { mediaMime: true, mediaName: true, file: { select: { data: true } } },
        });
        if (!m?.file)
            throw new common_1.NotFoundException('الملف غير متاح');
        return { data: m.file.data, mime: m.mediaMime, name: m.mediaName };
    }
    async retryFile(uid, user) {
        const { count } = await this.prisma.whatsAppMessage.updateMany({
            where: { ...this.visible(uid, user), mediaStatus: { in: ['HELD', 'FAILED', 'PENDING'] } },
            data: { mediaStatus: 'PENDING', mediaAttempts: 0, mediaNextAt: new Date(), mediaError: null },
        });
        if (!count)
            throw new common_1.NotFoundException('الملف غير متاح');
        this.media.kick();
        return { ok: true };
    }
    senders() {
        return this.prisma.whatsAppSender.findMany({ select: SENDER, orderBy: [{ active: 'desc' }, { name: 'asc' }] });
    }
    async createSender(dto) {
        const from = dto.messageId
            ? await this.prisma.whatsAppMessage.findUnique({ where: { uid: dto.messageId }, select: { phone: true, waUserId: true } })
            : null;
        const phone = from?.phone ?? (dto.phone?.trim() ? this.phone(dto.phone) : null);
        if (!phone && !from?.waUserId)
            throw new common_1.BadRequestException('اكتب رقم الهاتف');
        await this.assertFree(phone, from?.waUserId ?? null);
        const sections = await this.activeSections(dto.sectionIds);
        const sender = await this.prisma.whatsAppSender.create({
            data: { name: dto.name.trim(), phone, waUserId: from?.waUserId ?? null, warehouse: { connect: { uid: dto.warehouseId } }, sections: { connect: sections } },
            select: SAVED,
        });
        return this.adopt(sender);
    }
    async updateSender(uid, dto) {
        const old = await this.prisma.whatsAppSender.findUnique({ where: { uid } });
        if (!old)
            throw new common_1.NotFoundException('المرسل غير موجود');
        const phone = dto.phone?.trim() ? this.phone(dto.phone) : undefined;
        const moved = phone !== undefined && phone !== old.phone;
        if (moved)
            await this.assertFree(phone, null, old.id);
        const sections = dto.sectionIds ? await this.activeSections(dto.sectionIds) : undefined;
        const sender = await this.prisma.whatsAppSender.update({
            where: { uid },
            data: {
                ...(dto.name ? { name: dto.name.trim() } : {}),
                ...(dto.active !== undefined ? { active: dto.active } : {}),
                ...(moved ? { phone, ...(old.phone ? { waUserId: null } : {}) } : {}),
                ...(dto.warehouseId ? { warehouse: { connect: { uid: dto.warehouseId } } } : {}),
                ...(sections ? { sections: { set: sections } } : {}),
            },
            select: SAVED,
        });
        return this.adopt(sender);
    }
    async activeSections(uids) {
        const wanted = [...new Set(uids)];
        const sections = await this.prisma.whatsAppSection.findMany({ where: { uid: { in: wanted }, active: true }, select: { id: true } });
        if (sections.length !== wanted.length)
            throw new common_1.BadRequestException('القسم غير موجود أو موقوف');
        return sections;
    }
    phone(input) {
        const phone = (0, phone_1.normalizePhone)(input);
        if (!phone)
            throw new common_1.BadRequestException('رقم الهاتف غير صحيح. اكتبه مثل 01012345678 أو بكود الدولة');
        return phone;
    }
    async assertFree(phone, waUserId, exceptId) {
        const or = [...(phone ? [{ phone }] : []), ...(waUserId ? [{ waUserId }] : [])];
        const taken = await this.prisma.whatsAppSender.findFirst({ where: { OR: or, id: { not: exceptId } }, select: { name: true } });
        if (taken)
            throw new common_1.BadRequestException(`هذا الرقم مسجل باسم «${taken.name}»`);
    }
    async adopt({ id, waUserId, ...sender }) {
        if (sender.active) {
            const or = [...(sender.phone ? [{ phone: sender.phone }] : []), ...(waUserId ? [{ waUserId, phone: null }] : [])];
            const mine = { allowed: false, OR: or };
            await this.prisma.$transaction([
                this.prisma.whatsAppMessage.updateMany({ where: { ...mine, mediaStatus: 'HELD' }, data: { mediaStatus: 'PENDING', mediaNextAt: new Date() } }),
                this.prisma.whatsAppMessage.updateMany({ where: mine, data: { allowed: true, senderId: id } }),
            ]);
            this.media.kick();
        }
        if (sender.sections.length === 1) {
            const only = await this.prisma.whatsAppSection.findUniqueOrThrow({ where: { uid: sender.sections[0].uid }, select: { id: true } });
            await this.prisma.whatsAppMessage.updateMany({ where: { senderId: id, allowed: true, sectionId: null }, data: { sectionId: only.id } });
        }
        return sender;
    }
};
exports.WhatsAppInboxService = WhatsAppInboxService;
exports.WhatsAppInboxService = WhatsAppInboxService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, whatsapp_media_service_1.WhatsAppMediaService])
], WhatsAppInboxService);
//# sourceMappingURL=whatsapp-inbox.service.js.map