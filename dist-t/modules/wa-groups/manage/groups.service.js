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
exports.GroupsService = void 0;
const common_1 = require("@nestjs/common");
const local_day_1 = require("../../../common/local-day");
const prisma_service_1 = require("../../../prisma/prisma.service");
const wa_link_service_1 = require("../link/wa-link.service");
const paper_1 = require("../read/paper");
const reading_service_1 = require("../read/reading.service");
const text_1 = require("../text");
const compare_1 = require("./compare");
const PAGE = 40;
const DAY = 86_400_000;
const LIVE = { revoked: false };
const OPEN = { ...LIVE, movements: { some: { recordType: null } } };
const MOVEMENT = {
    uid: true, direction: true, rawItem: true, rawQty: true, rawUnit: true, item: true, qty: true, unit: true, price: true, vehicleNo: true, partyName: true,
    recordType: true, recordUid: true, product: { select: { uid: true, name: true } },
};
const shiftDay = (day, n) => new Date(Date.parse(day) + n * DAY);
let GroupsService = class GroupsService {
    constructor(prisma, link, reading) {
        this.prisma = prisma;
        this.link = link;
        this.reading = reading;
        this.shape = {
            id: true, uid: true, docNo: true, docDate: true, docTotal: true, senderName: true, fromMe: true, type: true, text: true, typed: true, sentAt: true, edited: true, revoked: true, readStatus: true, goods: true,
            question: true, corrected: true, mediaMime: true, mediaName: true, mediaError: true, file: { select: { size: true } },
            movements: { select: MOVEMENT, orderBy: { id: 'asc' } },
        };
    }
    async find(uid) {
        const g = await this.prisma.waGroup.findUnique({ where: { uid }, include: { warehouse: { select: { id: true, uid: true, name: true } } } });
        if (!g)
            throw new common_1.NotFoundException('الجروب غير موجود');
        return g;
    }
    async list() {
        const [groups, review, digests, counts, open] = await Promise.all([
            this.prisma.waGroup.findMany({ where: { active: true }, orderBy: { id: 'asc' }, include: { warehouse: { select: { uid: true, name: true } } } }),
            this.prisma.waGroupMessage.groupBy({ by: ['groupId'], where: { ...LIVE, readStatus: 'UNCLEAR' }, _count: { _all: true } }),
            this.prisma.waDigest.findMany({ orderBy: { day: 'desc' }, distinct: ['groupId'], select: { groupId: true, day: true, text: true } }),
            this.prisma.waGroupMessage.groupBy({ by: ['groupId'], where: LIVE, _count: { _all: true }, _max: { sentAt: true } }),
            this.prisma.waGroupMessage.groupBy({ by: ['groupId'], where: OPEN, _count: { _all: true } }),
        ]);
        return groups.map(({ createdAt: _c, updatedAt: _u, active: _a, ...g }) => {
            const d = digests.find((x) => x.groupId === g.id);
            const c = counts.find((x) => x.groupId === g.id);
            return { ...g, messages: c?._count._all ?? 0, lastAt: c?._max.sentAt ?? null, open: open.find((x) => x.groupId === g.id)?._count._all ?? 0, review: review.find((r) => r.groupId === g.id)?._count._all ?? 0, digest: d ? { day: d.day, text: d.text } : null };
        });
    }
    async add(raw) {
        const name = await this.free(raw);
        await this.prisma.waGroup.upsert({ where: { name }, create: { name }, update: { active: true, status: 'SEARCHING', similar: [] } });
        await this.link.search();
    }
    async remove(uid) {
        const g = await this.find(uid);
        await this.prisma.waGroup.update({ where: { id: g.id }, data: { active: false } });
    }
    async free(raw, except) {
        const name = raw.trim().replace(/\s+/g, ' ');
        if (!name)
            throw new common_1.BadRequestException('اكتب اسم الجروب');
        const all = await this.prisma.waGroup.findMany({ select: { id: true, name: true, active: true } });
        const same = all.find((x) => x.id !== except && (0, text_1.norm)(x.name) === (0, text_1.norm)(name));
        if (same && (same.active || except))
            throw new common_1.BadRequestException('هذا الجروب مضاف بالفعل');
        return same?.name ?? name;
    }
    async update(uid, dto) {
        const g = await this.find(uid);
        const name = dto.name === undefined ? undefined : await this.free(dto.name, g.id);
        const renamed = name !== undefined && name !== g.name;
        let warehouseId;
        if (dto.warehouseId !== undefined) {
            const w = dto.warehouseId ? await this.prisma.warehouse.findUnique({ where: { uid: dto.warehouseId }, select: { id: true } }) : null;
            if (dto.warehouseId && !w)
                throw new common_1.BadRequestException('المخزن غير موجود');
            warehouseId = w?.id ?? null;
        }
        await this.prisma.waGroup.update({ where: { id: g.id }, data: { ...(renamed ? { name, status: 'SEARCHING', similar: [] } : {}), warehouseId, instructions: dto.instructions, recordIn: dto.recordIn, recordOut: dto.recordOut } });
        if (renamed)
            await this.link.search();
    }
    async messages(uid, q) {
        const g = await this.find(uid);
        const at = q.before ? await this.prisma.waGroupMessage.findUnique({ where: { uid: q.before }, select: { id: true, sentAt: true } }) : null;
        const rows = await this.prisma.waGroupMessage.findMany({
            where: {
                groupId: g.id,
                ...(q.show === 'goods' ? { goods: true } : q.show === 'unclear' ? { readStatus: 'UNCLEAR', revoked: false } : q.show === 'open' ? OPEN : {}),
                ...(at ? { OR: [{ sentAt: { lt: at.sentAt } }, { sentAt: at.sentAt, id: { lt: at.id } }] } : {}),
            },
            orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: PAGE + 1, select: this.shape,
        });
        return { hasMore: rows.length > PAGE, data: await this.views(rows.slice(0, PAGE).reverse()) };
    }
    async message(uid) {
        const m = await this.prisma.waGroupMessage.findUnique({ where: { uid }, select: this.shape });
        if (!m)
            throw new common_1.NotFoundException('الرسالة غير موجودة');
        return (await this.views([m]))[0];
    }
    async views(rows) {
        const recorded = rows.some((m) => m.docNo) ? await this.prisma.waGroupMessage.findMany({
            where: { ...LIVE, docNo: { in: rows.flatMap((m) => m.docNo ?? []) }, movements: { some: { recordUid: { not: null } } } },
            orderBy: { sentAt: 'desc' }, select: { id: true, docNo: true, sentAt: true, movements: { select: { partyName: true } } },
        }) : [];
        return rows.map((m) => { const { file, id: _id, ...rest } = m; return { ...rest, hasFile: !!file, sameDoc: (0, paper_1.sameDoc)(m, recorded) }; });
    }
    async file(uid) {
        const m = await this.prisma.waGroupMessage.findUnique({ where: { uid }, select: { mediaMime: true, mediaName: true, file: true } });
        if (!m?.file)
            throw new common_1.NotFoundException('الملف غير موجود');
        return { data: Buffer.from(m.file.data), mime: m.mediaMime, name: m.mediaName };
    }
    async summary(uid, { from, to }) {
        if (from > to)
            throw new common_1.BadRequestException('تاريخ البداية بعد النهاية');
        const g = await this.find(uid);
        const sentAt = (0, local_day_1.localDayRange)(from, to);
        const [rows, digests, waiting, recorded] = await Promise.all([
            this.prisma.waMovement.findMany({
                where: { message: { groupId: g.id, ...LIVE, sentAt } }, orderBy: [{ message: { sentAt: 'desc' } }, { id: 'asc' }],
                select: { id: true, productId: true, ...MOVEMENT, message: { select: { uid: true, sentAt: true, senderName: true, readStatus: true } } },
            }),
            this.prisma.waDigest.findMany({ where: { groupId: g.id, day: { gte: from, lte: to } }, orderBy: { day: 'desc' }, select: { day: true, text: true } }),
            this.prisma.waGroupMessage.groupBy({ by: ['readStatus'], where: { groupId: g.id, ...LIVE, sentAt }, _count: { _all: true } }),
            this.recorded(g.warehouseId, from, to),
        ]);
        const told = rows.map((r) => ({ id: r.id, day: (0, local_day_1.localDayOf)(r.message.sentAt), direction: r.direction, productId: r.productId, item: r.item, qty: r.qty, vehicleNo: r.vehicleNo, recordUid: r.recordUid }));
        const states = (0, compare_1.compare)(told, recorded);
        const items = new Map();
        for (const r of rows) {
            const key = `${r.productId ?? (0, text_1.norm)(r.item)}|${(0, text_1.norm)(r.unit)}`;
            const x = items.get(key) ?? { item: r.item, unit: r.unit, in: 0, out: 0 };
            if (r.direction === 'IN')
                x.in = (0, text_1.round3)(x.in + r.qty);
            else
                x.out = (0, text_1.round3)(x.out + r.qty);
            items.set(key, x);
        }
        const count = (s) => waiting.find((w) => w.readStatus === s)?._count._all ?? 0;
        return {
            items: [...items.values()].sort((a, b) => b.in + b.out - a.in - a.out),
            movements: rows.map(({ id, productId: _p, ...r }) => ({ ...r, ...states.get(id) })),
            digests, unclear: count('UNCLEAR'), waiting: count('PENDING') + count('FAILED'), messages: waiting.reduce((n, w) => n + w._count._all, 0),
        };
    }
    async recorded(warehouseId, from, to) {
        const date = { gte: shiftDay(from, -2), lt: shiftDay(to, 3) };
        const [manifests, invoices, adjustments, products] = await Promise.all([
            this.prisma.manifest.findMany({ where: { date, ...(warehouseId ? { OR: [{ invoiceId: null }, { invoice: { warehouseId } }] } : {}) }, select: { uid: true, no: true, date: true, vehicleNo: true, items: true } }),
            this.prisma.invoice.findMany({
                where: { date, kind: 'PURCHASE', fake: false, pending: false, ...(warehouseId ? { warehouseId } : {}) },
                select: { uid: true, no: true, date: true, items: { where: { product: { service: false } }, select: { qty: true, productId: true, product: { select: { name: true } } } } },
            }),
            this.prisma.adjustment.findMany({ where: { date, ...(warehouseId ? { warehouseId } : {}) }, select: { uid: true, date: true, qty: true, productId: true, product: { select: { name: true } } } }),
            this.reading.products(),
        ]);
        const byName = new Map(products.map((p) => [(0, text_1.norm)(p.name), p.id]));
        const day = (d) => d.toISOString().slice(0, 10);
        const merge = (list) => {
            const m = new Map();
            for (const r of list) {
                const k = `${r.productId ?? (0, text_1.norm)(r.item)}`;
                const x = m.get(k);
                if (x)
                    x.qty = (0, text_1.round3)(x.qty + r.qty);
                else
                    m.set(k, { ...r });
            }
            return [...m.values()];
        };
        return [
            ...manifests.flatMap((x) => merge(x.items.map((i) => ({ uid: x.uid, type: 'MANIFEST', no: x.no, day: day(x.date), direction: 'OUT', item: i.name, productId: byName.get((0, text_1.norm)(i.name)) ?? null, qty: i.qty, vehicleNo: x.vehicleNo })))),
            ...invoices.flatMap((x) => merge(x.items.map((i) => ({ uid: x.uid, type: 'PURCHASE', no: x.no, day: day(x.date), direction: 'IN', item: i.product.name, productId: i.productId, qty: i.qty, vehicleNo: null })))),
            ...adjustments.map((x) => ({ uid: x.uid, type: 'ADJUSTMENT', no: null, day: day(x.date), direction: (x.qty > 0 ? 'IN' : 'OUT'), item: x.product.name, productId: x.productId, qty: Math.abs(x.qty), vehicleNo: null })),
        ];
    }
};
exports.GroupsService = GroupsService;
exports.GroupsService = GroupsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, wa_link_service_1.WaLinkService, reading_service_1.ReadingService])
], GroupsService);
//# sourceMappingURL=groups.service.js.map