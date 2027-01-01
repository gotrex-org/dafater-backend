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
exports.TeachService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
const reading_service_1 = require("../read/reading.service");
const paper_1 = require("../read/paper");
const rules_1 = require("../read/rules");
const text_1 = require("../text");
const groups_service_1 = require("./groups.service");
const DONE = { OR: [{ recordUid: { not: null } }, { recordType: 'NONE' }] };
const REREAD_DAYS = 7;
let TeachService = class TeachService {
    constructor(prisma, groups, reading) {
        this.prisma = prisma;
        this.groups = groups;
        this.reading = reading;
    }
    async load(uid) {
        const m = await this.prisma.waGroupMessage.findUnique({ where: { uid }, include: { movements: { orderBy: { id: 'asc' } } } });
        if (!m)
            throw new common_1.NotFoundException('الرسالة غير موجودة');
        return m;
    }
    async edited(dto) {
        const uids = dto.movements.flatMap((x) => x.productId || []);
        const products = await this.prisma.product.findMany({ where: { uid: { in: uids } }, select: { id: true, uid: true, name: true } });
        return dto.movements.map((x) => {
            const p = products.find((y) => y.uid === x.productId);
            if (x.productId && !p)
                throw new common_1.BadRequestException('الصنف غير موجود');
            return { was: x.was, direction: x.direction, productId: p?.id ?? null, item: p?.name ?? x.item.trim(), qty: x.qty, unit: x.unit?.trim() || null, price: x.price ?? null, vehicleNo: x.vehicleNo?.trim() || null, partyName: x.partyName?.trim() || null };
        });
    }
    async suggest(uid, dto) {
        const m = await this.load(uid);
        const said = [m.text, dto.typed ?? m.typed].filter(Boolean).join('\n');
        return (0, rules_1.suggestRules)(said, m.movements, await this.edited(dto)).map(({ key, text }) => ({ key, text }));
    }
    async save(uid, dto) {
        const m = await this.load(uid);
        if (m.movements.some((x) => x.recordUid))
            throw new common_1.BadRequestException('هذه الرسالة مسجلة في دفاتر. ألغِ ربطها أولاً ثم عدّلها');
        const after = await this.edited(dto);
        const typed = dto.typed === undefined ? m.typed : dto.typed.trim() || null;
        const rules = (0, rules_1.suggestRules)([m.text, typed].filter(Boolean).join('\n'), m.movements, after).filter((r) => dto.learn.includes(r.key));
        await this.prisma.$transaction(async (tx) => {
            await tx.waMovement.deleteMany({ where: { messageId: m.id } });
            if (after.length) {
                await tx.waMovement.createMany({
                    data: after.map(({ was, ...x }) => {
                        const b = was === undefined ? undefined : m.movements[was];
                        return { ...x, messageId: m.id, rawItem: b?.rawItem ?? x.item, rawQty: b?.rawQty ?? x.qty, rawUnit: b ? b.rawUnit : x.unit, rawPrice: b ? b.rawPrice : x.price, guessId: b?.guessId ?? null };
                    }),
                });
            }
            await tx.waGroupMessage.update({ where: { id: m.id }, data: {
                    typed, docNo: dto.docNo === undefined ? undefined : (0, paper_1.cleanNo)(dto.docNo), docDate: dto.docDate, docTotal: dto.docTotal, corrected: true, goods: !!after.length, readStatus: 'READ', question: null,
                } });
            for (const r of rules)
                await this.learn(tx, m.groupId, r);
        });
        return { learned: rules.map((r) => r.text), updated: rules.length ? await this.reapply(m.groupId) : 0 };
    }
    learn(tx, groupId, r) {
        const data = { kind: r.data.kind, text: r.text, data: r.data };
        return tx.waRule.upsert({ where: { groupId_key: { groupId, key: r.key } }, create: { groupId, key: r.key, ...data }, update: data });
    }
    async reapply(groupId) {
        const [rules, products, rows] = await Promise.all([
            this.reading.rules(groupId), this.reading.products(),
            this.prisma.waMovement.findMany({ where: { message: { groupId, corrected: false }, recordUid: null, recordType: null } }),
        ]);
        let n = 0;
        for (const r of rows) {
            const x = (0, rules_1.applyRules)({ ...r, productId: r.guessId }, rules, products);
            if (x.productId === r.productId && x.item === r.item && x.qty === r.qty && x.unit === r.unit && x.price === r.price)
                continue;
            await this.prisma.waMovement.update({ where: { id: r.id }, data: { productId: x.productId, item: x.item, qty: x.qty, unit: x.unit, price: x.price } });
            n++;
        }
        return n;
    }
    async rules(uid) {
        const g = await this.groups.find(uid);
        return this.prisma.waRule.findMany({ where: { groupId: g.id }, orderBy: { id: 'desc' }, select: { uid: true, kind: true, text: true, createdAt: true } });
    }
    async note(uid, text) {
        const g = await this.groups.find(uid);
        const t = text.trim();
        if (!t)
            throw new common_1.BadRequestException('اكتب ما تريد أن يتعلمه');
        await this.learn(this.prisma, g.id, { key: `note:${(0, text_1.norm)(t).slice(0, 200)}`, text: t, data: { kind: 'NOTE', text: t } });
    }
    async forget(uid, ruleUid) {
        const g = await this.groups.find(uid);
        const { count } = await this.prisma.waRule.deleteMany({ where: { uid: ruleUid, groupId: g.id } });
        if (!count)
            throw new common_1.NotFoundException('غير موجود');
        await this.reapply(g.id);
    }
    async reread(uid) {
        const g = await this.groups.find(uid);
        const { count } = await this.prisma.waGroupMessage.updateMany({
            where: { groupId: g.id, corrected: false, revoked: false, sentAt: { gte: new Date(Date.now() - REREAD_DAYS * 86_400_000) }, movements: { none: DONE } },
            data: { readStatus: 'PENDING', attempts: 0, question: null },
        });
        this.reading.kick();
        return { count };
    }
    async record(uid, dto) {
        const m = await this.load(uid);
        const rows = m.movements.filter((x) => x.direction === dto.direction);
        if (!rows.length)
            throw new common_1.BadRequestException('لا توجد حركة لتسجيلها');
        if (rows.some((x) => x.recordUid))
            throw new common_1.BadRequestException('هذه الحركة مسجلة بالفعل');
        const uids = dto.uids ?? [];
        if (dto.type !== 'NONE') {
            const need = dto.type === 'ADJUSTMENT' ? rows.length : 1;
            const where = { uid: { in: uids } };
            const found = dto.type === 'MANIFEST' ? await this.prisma.manifest.count({ where })
                : dto.type === 'PURCHASE' ? await this.prisma.invoice.count({ where: { ...where, kind: 'PURCHASE' } })
                    : await this.prisma.adjustment.count({ where });
            if (uids.length !== need || found !== need)
                throw new common_1.BadRequestException('المستند غير موجود');
        }
        await this.prisma.$transaction([
            ...rows.map((x, i) => this.prisma.waMovement.update({
                where: { id: x.id }, data: { recordType: dto.type, recordUid: dto.type === 'NONE' ? null : uids[dto.type === 'ADJUSTMENT' ? i : 0], recordedAt: new Date() },
            })),
            ...(dto.always ? [this.prisma.waGroup.update({ where: { id: m.groupId }, data: dto.direction === 'IN' ? { recordIn: dto.type } : { recordOut: dto.type } })] : []),
        ]);
    }
    async unrecord(uid) {
        const m = await this.load(uid);
        await this.prisma.waMovement.updateMany({ where: { messageId: m.id }, data: { recordType: null, recordUid: null, recordedAt: null } });
    }
};
exports.TeachService = TeachService;
exports.TeachService = TeachService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, groups_service_1.GroupsService, reading_service_1.ReadingService])
], TeachService);
//# sourceMappingURL=teach.service.js.map