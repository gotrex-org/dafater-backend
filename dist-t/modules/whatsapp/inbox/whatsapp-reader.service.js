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
exports.WhatsAppReaderService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
const local_day_1 = require("../../../common/local-day");
const SELECT = {
    id: true, uid: true, waMessageId: true, phone: true, profileName: true, type: true, text: true, sentAt: true, replyToWaId: true,
    status: true, reviewedAt: true, reviewedBy: { select: { uid: true, name: true } },
    mediaStatus: true, mediaMime: true, mediaName: true, mediaAttempts: true,
    section: { select: { uid: true, name: true } },
    sender: { select: { uid: true, name: true, warehouse: { select: { uid: true, name: true } } } },
};
let WhatsAppReaderService = class WhatsAppReaderService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(q) {
        const limit = q.limit ?? 50;
        const sentAt = (0, local_day_1.localDayRange)(q.from, q.to);
        const where = {
            allowed: !q.blocked,
            ...(q.status ? { status: q.status } : {}),
            ...(q.senderId ? { sender: { uid: q.senderId } } : {}),
            ...(q.sectionId === 'none' ? { sectionId: null } : q.sectionId ? { section: { uid: q.sectionId } } : {}),
            ...(sentAt ? { sentAt } : {}),
        };
        if (q.before) {
            const at = await this.prisma.whatsAppMessage.findUnique({ where: { uid: q.before }, select: { id: true, sentAt: true } });
            if (at)
                where.AND = { OR: [{ sentAt: { lt: at.sentAt } }, { sentAt: at.sentAt, id: { lt: at.id } }] };
        }
        const rows = await this.prisma.whatsAppMessage.findMany({ where, select: SELECT, orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: limit + 1 });
        const page = rows.slice(0, limit).reverse();
        const [quoted, changes] = await Promise.all([
            this.prisma.whatsAppMessage.findMany({
                where: { allowed: !q.blocked, waMessageId: { in: page.flatMap((m) => m.replyToWaId ?? []) } },
                select: { waMessageId: true, type: true, text: true, sender: { select: { name: true } }, profileName: true },
            }),
            this.prisma.whatsAppMessage.findMany({
                where: { allowed: !q.blocked, type: { in: ['edit', 'revoke'] }, replyToWaId: { in: page.map((m) => m.waMessageId) } },
                select: { replyToWaId: true, type: true }, orderBy: { id: 'asc' },
            }),
        ]);
        const quote = new Map(quoted.map(({ waMessageId, sender, profileName, ...r }) => [waMessageId, { ...r, senderName: sender?.name ?? profileName }]));
        const change = new Map(changes.map((c) => [c.replyToWaId, c.type]));
        return {
            hasMore: rows.length > limit,
            data: page.map(({ id: _id, waMessageId, replyToWaId, ...m }) => ({
                ...m,
                isReply: !!replyToWaId,
                replyTo: (replyToWaId && quote.get(replyToWaId)) || null,
                changedLater: change.get(waMessageId) ?? null,
            })),
        };
    }
    async counts(owner) {
        const [groups, sections, blocked] = await Promise.all([
            this.prisma.whatsAppMessage.groupBy({ by: ['sectionId'], where: { allowed: true, status: 'NEW' }, _count: { _all: true } }),
            this.prisma.whatsAppSection.findMany({ select: { id: true, uid: true } }),
            owner ? this.prisma.whatsAppMessage.count({ where: { allowed: false, status: 'NEW' } }) : 0,
        ]);
        const of = (id) => groups.find((g) => g.sectionId === id)?._count._all ?? 0;
        return {
            new: groups.reduce((n, g) => n + g._count._all, 0),
            unsorted: of(null),
            sections: Object.fromEntries(sections.map((s) => [s.uid, of(s.id)])),
            blocked,
        };
    }
};
exports.WhatsAppReaderService = WhatsAppReaderService;
exports.WhatsAppReaderService = WhatsAppReaderService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WhatsAppReaderService);
//# sourceMappingURL=whatsapp-reader.service.js.map