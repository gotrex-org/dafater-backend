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
exports.OutsideReader = void 0;
const common_1 = require("@nestjs/common");
const local_day_1 = require("../../../common/local-day");
const prisma_service_1 = require("../../../prisma/prisma.service");
const image_1 = require("./image");
const reader_1 = require("./reader");
const reading_service_1 = require("./reading.service");
const TAKE = 12;
const BYTES = 700 * 1024;
const IMAGE = 450 * 1024;
let OutsideReader = class OutsideReader {
    constructor(prisma, reading) {
        this.prisma = prisma;
        this.reading = reading;
    }
    async group(uid) {
        const g = await this.prisma.waGroup.findFirst({ where: { uid, active: true }, include: { warehouse: true } });
        if (!g)
            throw new common_1.NotFoundException('الجروب غير موجود');
        return g;
    }
    waiting(groupId) {
        return this.prisma.waGroupMessage.count({ where: { groupId, ...reading_service_1.WAITING, readStatus: { in: ['PENDING', 'FAILED'] } } });
    }
    async groups() {
        const list = await this.prisma.waGroup.findMany({ where: { active: true }, orderBy: { id: 'asc' } });
        return Promise.all(list.map(async (g) => ({ groupId: g.uid, name: g.name, unread: await this.waiting(g.id) })));
    }
    async guide(uid) {
        const g = await this.group(uid);
        return (0, reader_1.guideOf)(await this.reading.context(g, g.warehouse?.name ?? null));
    }
    async unread(uid) {
        const g = await this.group(uid);
        const ids = await this.reading.next(g.id, { take: TAKE, bytes: BYTES, each: IMAGE, retry: true, pdf: false });
        if (!ids.length)
            return { before: [], list: [], after: 0 };
        const { before, list } = await this.reading.load(g.id, ids);
        for (const m of list) {
            if (m.file?.mime === 'application/pdf') {
                delete m.file;
                m.text = `${m.text ?? ''} (معها ملف PDF لا يظهر هنا)`;
            }
            if (m.file)
                m.file = await (0, image_1.smaller)(Buffer.from(m.file.data), m.file.mime, IMAGE);
        }
        return { before, list, after: (await this.waiting(g.id)) - ids.length };
    }
    async save(uid, results) {
        const g = await this.group(uid);
        const asked = results.flatMap((r) => Number(/^\[?m(\d+)\]?$/.exec(r.ref.trim())?.[1] ?? NaN)).filter((n) => Number.isSafeInteger(n) && n < 2 ** 31);
        const rows = await this.prisma.waGroupMessage.findMany({ where: { id: { in: asked }, groupId: g.id, ...reading_service_1.WAITING, readStatus: { in: ['PENDING', 'FAILED'] } }, select: { id: true, sentAt: true } });
        if (!rows.length)
            throw new common_1.BadRequestException('لا توجد رسائل تنتظر القراءة بهذه الأرقام. اطلب الرسائل من جديد');
        await this.reading.apply(await this.reading.context(g, g.warehouse?.name ?? null), rows, results);
        const review = await this.prisma.waGroupMessage.findMany({ where: { id: { in: rows.map((r) => r.id) }, readStatus: 'UNCLEAR' }, select: { id: true, question: true } });
        return {
            saved: rows.length, skipped: results.length - rows.length, needsReview: review.map((r) => ({ ref: `m${r.id}`, question: r.question })),
            days: [...new Set(rows.map((r) => (0, local_day_1.localDayOf)(r.sentAt)))].sort(), unreadLeft: await this.waiting(g.id),
        };
    }
    async daySummary(uid, day, text) {
        const g = await this.group(uid);
        await this.prisma.waDigest.upsert({ where: { groupId_day: { groupId: g.id, day } }, create: { groupId: g.id, day, text }, update: { text } });
    }
};
exports.OutsideReader = OutsideReader;
exports.OutsideReader = OutsideReader = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, reading_service_1.ReadingService])
], OutsideReader);
//# sourceMappingURL=outside-reader.js.map