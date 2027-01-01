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
exports.IngestService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
let IngestService = class IngestService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async known(groupId) {
        const rows = await this.prisma.waGroupMessage.findMany({ where: { groupId, mediaError: null }, orderBy: { id: 'desc' }, take: 2000, select: { waId: true } });
        return new Set(rows.map((r) => r.waId));
    }
    async save(groupId, list) {
        for (const m of list) {
            const { count } = await this.prisma.waGroupMessage.createMany({
                skipDuplicates: true,
                data: { groupId, waId: m.waId, senderName: m.sender, fromMe: m.fromMe, type: m.type, text: m.text, sentAt: m.sentAt, revoked: m.revoked, mediaName: m.fileName },
            });
            const where = { groupId_waId: { groupId, waId: m.waId } };
            if (!count)
                await this.change(groupId, m);
            if (m.file) {
                const file = { data: m.file.data, size: m.file.data.length };
                await this.prisma.waGroupMessage.update({ where, data: { mediaMime: m.file.mime, mediaError: null, file: { upsert: { create: file, update: file } } } });
            }
            else if (count && m.fileError)
                await this.prisma.waGroupMessage.update({ where, data: { mediaError: m.fileError } });
        }
    }
    async change(groupId, m) {
        const old = await this.prisma.waGroupMessage.findUnique({
            where: { groupId_waId: { groupId, waId: m.waId } }, include: { movements: { select: { recordUid: true } } },
        });
        if (!old || old.revoked)
            return;
        const where = { id: old.id };
        if (m.revoked) {
            await this.prisma.waGroupMessage.update({ where, data: { revoked: true } });
            return;
        }
        const newText = m.text !== null && m.text !== old.text;
        const newFile = !!m.file && !!old.mediaError;
        if (!newText && !newFile)
            return;
        const mine = old.corrected || old.movements.some((x) => x.recordUid);
        if (mine && !newText)
            return;
        await this.prisma.waGroupMessage.update({
            where, data: { ...(newText && { text: m.text, edited: true }), ...(mine ? { readStatus: 'UNCLEAR', question: 'المرسل عدّل الرسالة بعد مراجعتها' } : { readStatus: 'PENDING', attempts: 0, question: null }) },
        });
    }
};
exports.IngestService = IngestService;
exports.IngestService = IngestService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], IngestService);
//# sourceMappingURL=ingest.service.js.map