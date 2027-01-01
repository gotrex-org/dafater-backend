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
exports.ReadingService = exports.WAITING = void 0;
exports.withoutReader = withoutReader;
const common_1 = require("@nestjs/common");
const local_day_1 = require("../../../common/local-day");
const prisma_service_1 = require("../../../prisma/prisma.service");
const paper_1 = require("./paper");
const reader_1 = require("./reader");
const rules_1 = require("./rules");
const BATCH = 20;
const BATCH_BYTES = 12 * 1024 * 1024;
const FILE_BYTES = 5 * 1024 * 1024;
const CONTEXT = 8;
const MAX_TRIES = 4;
const RETRY_MS = 10 * 60_000;
exports.WAITING = { revoked: false, corrected: false };
function withoutReader(m) {
    if (m.text || m.typed)
        return null;
    if (m.type === 'audio')
        return { question: 'رسالة صوتية. اسمعها واكتب ما فيها' };
    if (['sticker', 'location', 'contacts', 'poll'].includes(m.type))
        return { question: null };
    if (m.mediaError)
        return { question: `${m.mediaError}. افتح الرسالة من واتساب واكتب ما فيها` };
    if (!(0, reader_1.canSee)(m.mediaMime) || m.size > FILE_BYTES)
        return { question: 'لا يمكن قراءة هذا الملف. افتحه واكتب ما فيه' };
    return null;
}
let ReadingService = class ReadingService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger('WaGroups');
        this.reader = new reader_1.ClaudeReader();
        this.lastError = null;
        this.busy = false;
        this.again = false;
    }
    get configured() { return this.reader.configured; }
    onModuleInit() { this.timer = setInterval(() => this.kick(), RETRY_MS); this.timer.unref(); }
    onModuleDestroy() { clearInterval(this.timer); }
    kick() {
        if (this.busy) {
            this.again = true;
            return;
        }
        this.busy = true;
        void this.drain().catch((e) => this.logger.error(`القراءة: ${e?.message}`)).finally(() => { this.busy = false; });
    }
    async drain() {
        do {
            this.again = false;
            for (const g of await this.prisma.waGroup.findMany({ where: { active: true }, include: { warehouse: true } }))
                await this.group(g, g.warehouse?.name ?? null);
        } while (this.again);
    }
    async products() {
        return this.prisma.product.findMany({ where: { hidden: false, service: false }, select: { id: true, name: true, unit: true }, orderBy: { id: 'asc' } });
    }
    async rules(groupId) {
        return (await this.prisma.waRule.findMany({ where: { groupId }, orderBy: { id: 'asc' } })).map((r) => r.data);
    }
    async context(g, warehouse) {
        return { name: g.name, warehouse, instructions: g.instructions, rules: await this.rules(g.id), products: await this.products() };
    }
    async next(groupId, o) {
        const tried = [...(o.tried ?? [])];
        for (;;) {
            const rows = await this.prisma.waGroupMessage.findMany({
                where: { groupId, ...exports.WAITING, id: { notIn: tried }, OR: [{ readStatus: 'PENDING' }, { readStatus: 'FAILED', ...(o.retry ? {} : { attempts: { lt: MAX_TRIES } }) }] },
                orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], take: o.take, include: { file: { select: { size: true } } },
            });
            if (!rows.length)
                return [];
            const batch = [];
            let bytes = 0;
            for (const m of rows) {
                const size = m.file?.size ?? 0;
                const skip = withoutReader({ ...m, size }) ?? (!o.pdf && m.mediaMime === 'application/pdf' && !m.text && !m.typed ? { question: 'ملف PDF. افتحه واكتب ما فيه' } : null);
                if (skip) {
                    tried.push(m.id);
                    await this.prisma.waGroupMessage.update({ where: { id: m.id }, data: { readStatus: skip.question ? 'UNCLEAR' : 'READ', question: skip.question, goods: !!skip.question } });
                    continue;
                }
                const seen = (0, reader_1.canSee)(m.mediaMime) && size <= FILE_BYTES ? Math.min(size, o.each ?? size) : 0;
                if (batch.length && bytes + seen > o.bytes)
                    break;
                bytes += seen;
                batch.push(m.id);
            }
            if (batch.length)
                return batch;
        }
    }
    async load(groupId, ids) {
        const rows = await this.prisma.waGroupMessage.findMany({ where: { id: { in: ids } }, orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], include: { file: true } });
        const before = await this.prisma.waGroupMessage.findMany({
            where: { groupId, revoked: false, id: { notIn: ids }, sentAt: { lte: rows[0].sentAt } }, orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: CONTEXT,
        });
        const shape = (m) => ({
            ref: `m${m.id}`, sender: m.senderName ?? 'غير معروف', at: m.sentAt.toLocaleString('sv-SE', { timeZone: 'Africa/Cairo' }).slice(0, 16),
            text: [m.text, m.typed].filter(Boolean).join('\n') || (m.type === 'text' ? null : `(${m.type})`),
        });
        const list = rows.map((m) => ({ ...shape(m), ...(m.file && (0, reader_1.canSee)(m.mediaMime) && m.file.size <= FILE_BYTES ? { file: { mime: m.mediaMime, data: m.file.data } } : {}) }));
        return { rows, before: before.reverse().map(shape), list };
    }
    async group(g, warehouse) {
        const context = await this.context(g, warehouse);
        const days = new Set();
        const tried = [];
        for (;;) {
            const ids = await this.next(g.id, { tried, take: BATCH, bytes: BATCH_BYTES, pdf: true });
            if (!ids.length || !this.configured)
                break;
            tried.push(...ids);
            const read = await this.batch(context, g.id, ids);
            if (!read)
                break;
            read.forEach((d) => days.add(d));
        }
        for (const day of days)
            await this.digest(context, g.id, day);
    }
    async batch(context, groupId, ids) {
        const { rows, before, list } = await this.load(groupId, ids);
        let results;
        try {
            results = await this.reader.read(context, before, list);
            this.lastError = null;
        }
        catch (e) {
            this.lastError = (0, reader_1.readerProblem)(e);
            this.logger.error(`القراءة: ${e?.message}`);
            await this.prisma.waGroupMessage.updateMany({ where: { id: { in: ids } }, data: { readStatus: 'FAILED', attempts: { increment: 1 } } });
            return null;
        }
        const missing = await this.apply(context, rows, results);
        if (missing.length)
            await this.prisma.waGroupMessage.updateMany({ where: { id: { in: missing } }, data: { readStatus: 'FAILED', attempts: { increment: 1 } } });
        return rows.map((m) => (0, local_day_1.localDayOf)(m.sentAt));
    }
    async apply(context, rows, results) {
        const missing = [];
        for (const m of rows) {
            const r = results.find((x) => x.ref.replace(/[[\]\s]/g, '') === `m${m.id}`);
            if (!r) {
                missing.push(m.id);
                continue;
            }
            const good = r.movements.filter((x) => x.item.trim() && Number.isFinite(x.qty) && x.qty > 0);
            const price = (x) => (x.price !== null && Number.isFinite(x.price) && x.price > 0 ? x.price : null);
            const total = r.doc_total !== null && Number.isFinite(r.doc_total) && r.doc_total > 0 ? r.doc_total : null;
            const question = r.unclear?.trim() || (good.length < r.movements.length ? 'الكمية غير واضحة. اكتبها' : null) || (0, paper_1.totalProblem)(good.map((x) => ({ qty: x.qty, price: price(x) })), total);
            await this.write(m.id, good.map((x) => {
                const guess = context.products.find((p) => `p${p.id}` === x.product?.trim())?.id ?? null;
                return {
                    guessId: guess,
                    ...(0, rules_1.applyRules)({ direction: x.direction, rawItem: x.item.trim(), rawQty: x.qty, rawUnit: x.unit?.trim() || null, rawPrice: price(x), vehicleNo: x.vehicle?.trim() || null, partyName: x.party?.trim() || null, productId: guess }, context.rules, context.products),
                };
            }), {
                goods: r.goods || !!good.length, readStatus: question ? 'UNCLEAR' : 'READ', question,
                docNo: (0, paper_1.cleanNo)(r.doc_no), docDate: (0, paper_1.paperDay)(r.doc_date, (0, local_day_1.localDayOf)(m.sentAt)), docTotal: total,
            });
        }
        return missing;
    }
    async write(messageId, list, data) {
        await this.prisma.$transaction(async (tx) => {
            const free = await tx.waGroupMessage.count({ where: { id: messageId, corrected: false, movements: { none: { OR: [{ recordUid: { not: null } }, { recordType: 'NONE' }] } } } });
            if (!free)
                return;
            await tx.waMovement.deleteMany({ where: { messageId } });
            await tx.waGroupMessage.update({ where: { id: messageId }, data });
            if (list.length)
                await tx.waMovement.createMany({ data: list.map((m) => ({ ...m, messageId })) });
        });
    }
    async digest(context, groupId, day) {
        const rows = await this.prisma.waGroupMessage.findMany({
            where: { groupId, revoked: false, sentAt: (0, local_day_1.localDayRange)(day, day) }, orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], include: { movements: true },
        });
        if (!rows.length)
            return;
        const lines = rows.map((m) => {
            const said = [m.text, m.typed].filter(Boolean).join(' ') || `(${m.type})`;
            const read = m.movements.length ? (0, rules_1.describe)(m.movements) : m.readStatus === 'UNCLEAR' ? `غير واضحة: ${m.question}` : 'ليست بضاعة';
            return `- ${m.senderName ?? ''}: ${said} ⟵ ${read}`;
        });
        try {
            const text = await this.reader.digest(context, day, lines);
            await this.prisma.waDigest.upsert({ where: { groupId_day: { groupId, day } }, create: { groupId, day, text }, update: { text } });
        }
        catch (e) {
            this.logger.error(`ملخص ${day}: ${e?.message}`);
        }
    }
};
exports.ReadingService = ReadingService;
exports.ReadingService = ReadingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ReadingService);
//# sourceMappingURL=reading.service.js.map