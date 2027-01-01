"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WaLinkService = exports.SYNC_EVERY = void 0;
const common_1 = require("@nestjs/common");
const QRCode = __importStar(require("qrcode"));
const prisma_service_1 = require("../../../prisma/prisma.service");
const reading_service_1 = require("../read/reading.service");
const ingest_service_1 = require("../receive/ingest.service");
const text_1 = require("../text");
const wa_browser_1 = require("./wa-browser");
const MIN = 60_000;
exports.SYNC_EVERY = 3 * 60 * MIN;
const RETRY_AFTER = 15 * MIN;
const FIRST_DAYS = 7;
class Stop extends Error {
    constructor(why) {
        super(why);
        this.why = why;
    }
}
let WaLinkService = class WaLinkService {
    constructor(prisma, ingest, reading) {
        this.prisma = prisma;
        this.ingest = ingest;
        this.reading = reading;
        this.logger = new common_1.Logger('WaGroups');
        this.browser = new wa_browser_1.RealBrowser();
        this.timing = { poll: 1000, qr: 4 * MIN, open: 2 * MIN, load: 6 * MIN, code: 45_000 };
        this.phase = 'idle';
        this.current = null;
        this.qr = null;
        this.code = null;
        this.stopped = false;
        this.again = false;
    }
    onModuleInit() {
        this.timer = setInterval(() => this.tick().catch((e) => this.logger.error(e?.message)), MIN);
        this.timer.unref();
    }
    onModuleDestroy() { clearInterval(this.timer); this.stopped = true; }
    async tick() {
        const link = await this.row();
        if (link.linked && this.browser.configured && this.phase === 'idle' && (!link.nextSyncAt || link.nextSyncAt <= new Date()))
            this.background(false);
    }
    async row() {
        const where = { id: 1 };
        const link = await this.prisma.waLink.findUnique({ where });
        if (link)
            return link;
        await this.prisma.waLink.createMany({ data: where, skipDuplicates: true });
        return this.prisma.waLink.findUniqueOrThrow({ where });
    }
    save(data) { return this.prisma.waLink.update({ where: { id: 1 }, data }); }
    async status(linker) {
        const { linked, phone, lastSyncAt, nextSyncAt, lastError } = await this.row();
        return {
            linked, phone, lastSyncAt, nextSyncAt, lastError, phase: this.phase, group: this.current, browser: this.browser.configured,
            qr: linker && this.qr ? await QRCode.toDataURL(this.qr, { margin: 1, width: 320 }) : null,
            code: linker ? this.code : null,
            waiting: await this.prisma.waGroupMessage.count({ where: { ...reading_service_1.WAITING, readStatus: { in: ['PENDING', 'FAILED'] }, group: { active: true } } }),
            reader: this.reading.configured, readerError: this.reading.lastError, reading: this.reading.busy,
        };
    }
    async start(typed) {
        const phone = typed?.trim() ? (0, text_1.intlPhone)(typed) : undefined;
        if (phone === null)
            throw new common_1.BadRequestException('رقم الموبايل غير صحيح');
        if (!this.browser.configured)
            throw new common_1.BadRequestException('المتصفح غير مجهّز على السيرفر');
        if ((await this.row()).linked)
            throw new common_1.BadRequestException('الرقم مربوط بالفعل');
        this.background(true, phone);
    }
    async sync() {
        if (!(await this.row()).linked)
            throw new common_1.BadRequestException('اربط واتساب أولاً');
        this.background(false);
    }
    async search() {
        if (!(await this.row()).linked)
            return;
        if (this.phase === 'idle')
            this.background(false);
        else
            this.again = true;
    }
    cancel() { if (this.phase === 'qr' || this.phase === 'connecting')
        this.stopped = true; }
    async unlink() {
        if (this.phase !== 'idle')
            throw new common_1.BadRequestException('التحديث يعمل الآن. حاول بعد دقيقة');
        await this.browser.forget();
        await this.save({ linked: false, phone: null, nextSyncAt: null, lastError: null });
    }
    background(first, phone) {
        if (this.phase !== 'idle')
            return;
        this.phase = 'connecting';
        this.stopped = false;
        void this.run(first, phone).catch((e) => this.logger.error(`واتساب: ${e?.message}`)).finally(() => {
            this.phase = 'idle';
            this.qr = null;
            this.code = null;
            this.current = null;
            if (this.again) {
                this.again = false;
                void this.sync().catch(() => { });
            }
        });
    }
    async run(first, phone) {
        let session;
        try {
            if (first)
                await this.browser.forget();
            session = await this.browser.open();
            await this.enter(session, first, phone);
            this.phase = 'syncing';
            this.qr = null;
            this.code = null;
            await this.save({ linked: true, lastError: null, phone: await session.phone() });
            const failed = await this.groups(session);
            const now = Date.now();
            await this.save({ lastSyncAt: new Date(now), nextSyncAt: new Date(now + (failed.length ? RETRY_AFTER : exports.SYNC_EVERY)), lastError: failed.length ? `تعذرت قراءة: ${failed.join('، ')}. ستتم إعادة المحاولة` : null });
            this.reading.kick();
        }
        catch (e) {
            const why = e instanceof Stop ? e.why : 'failed';
            if (why === 'cancelled')
                return;
            if (why === 'expired') {
                await this.save({ lastError: phone ? 'لم يُكتب الكود على الموبايل. حاول مرة أخرى' : 'لم يتم مسح الكود. حاول مرة أخرى' });
                return;
            }
            if (why === 'phone') {
                await this.save({ lastError: 'لم يرسل واتساب كود الربط. راجع الرقم، أو حاول بعد قليل' });
                return;
            }
            if (why === 'loggedOut') {
                await this.save({ linked: false, nextSyncAt: null, lastError: 'تم فصل الرقم من واتساب. اربطه من جديد' });
                return;
            }
            this.logger.error(`واتساب: ${e?.message}`);
            await this.save((await this.row()).linked
                ? { nextSyncAt: new Date(Date.now() + RETRY_AFTER), lastError: 'تعذر فتح واتساب ويب. ستتم إعادة المحاولة تلقائياً' }
                : { lastError: 'تعذر فتح واتساب ويب. حاول مرة أخرى' });
        }
        finally {
            await session?.close().catch(() => { });
            if (!(await this.row()).linked)
                await this.browser.forget().catch(() => { });
        }
    }
    async enter(session, first, phone) {
        const { poll, qr, open, load, code } = this.timing;
        const began = Date.now();
        let scanned = 0;
        let asked = 0;
        let typed = 0;
        for (;;) {
            if (this.stopped)
                throw new Stop('cancelled');
            const s = await session.state();
            if (s.at === 'in')
                return;
            if (first && phone && s.at === 'qr' && !typed) {
                await session.usePhone(phone);
                typed = Date.now();
                continue;
            }
            if (typed && !scanned && s.at !== 'code' && Date.now() - typed > code)
                throw new Stop('phone');
            if (s.at === 'code') {
                scanned = Date.now();
                this.code = s.code;
                this.phase = 'qr';
                if (Date.now() - began > qr)
                    throw new Stop('expired');
            }
            else if (s.at === 'qr' && !typed) {
                scanned = Date.now();
                if (first) {
                    this.qr = s.qr;
                    this.phase = 'qr';
                    if (Date.now() - began > qr)
                        throw new Stop('expired');
                }
                else if (++asked > 8)
                    throw new Stop('loggedOut');
            }
            else if (this.phase === 'qr' && Date.now() - scanned > poll * 3) {
                this.phase = 'connecting';
                this.qr = null;
                this.code = null;
            }
            if (s.at === 'waiting' && Date.now() - Math.max(began, scanned) > (first && scanned ? load : open))
                throw new Stop('slow');
            await new Promise((r) => setTimeout(r, poll));
        }
    }
    async groups(session) {
        const failed = [];
        for (const g of await this.prisma.waGroup.findMany({ where: { active: true }, orderBy: { id: 'asc' } })) {
            if (this.stopped)
                break;
            this.current = g.name;
            const where = { id: g.id, name: g.name };
            try {
                const found = await session.find(g.name);
                await this.prisma.waGroup.updateMany({ where, data: { status: found.status, similar: found.status === 'NOT_FOUND' ? found.similar : [] } });
                if (found.status !== 'FOUND')
                    continue;
                const from = g.readAt ? new Date(g.readAt.getTime() - 86_400_000) : new Date(Date.now() - FIRST_DAYS * 86_400_000);
                const began = new Date();
                await this.ingest.save(g.id, await session.read(from, await this.ingest.known(g.id)));
                await this.prisma.waGroup.updateMany({ where, data: { readAt: began } });
            }
            catch (e) {
                this.logger.error(`جروب ${g.id}: ${e?.message}`);
                failed.push(g.name);
            }
        }
        this.current = null;
        return failed;
    }
};
exports.WaLinkService = WaLinkService;
exports.WaLinkService = WaLinkService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, ingest_service_1.IngestService, reading_service_1.ReadingService])
], WaLinkService);
//# sourceMappingURL=wa-link.service.js.map