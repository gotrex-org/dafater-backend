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
var EntriesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EntriesService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const agent_rate_1 = require("../../../common/agent-rate");
const cartons_account_1 = require("../../../common/cartons-account");
const usd_fifo_1 = require("../../../common/usd-fifo");
const prisma_service_1 = require("../../../prisma/prisma.service");
const transactions_dto_1 = require("../../transactions/dto/transactions.dto");
const transactions_service_1 = require("../../transactions/transactions.service");
const mcp_config_1 = require("../mcp.config");
const hidden_parties_1 = require("../tools/hidden-parties");
const entry_rules_1 = require("./entry-rules");
const ROLE_ERROR = { CLIENT: 'الحساب المختار ليس عميلاً', SUPPLIER: 'الحساب المختار ليس مورداً', PERSON: 'الحساب المختار ليس صاحب عهدة' };
const TARGET_AR = {
    client: 'عميل', supplier: 'مورد', warehouse: 'مخزن', external: 'مصروف خارجي', settlement: 'تسوية نقدية', custody: 'عهدة',
};
const round = (n) => Math.round(n * 100) / 100;
let EntriesService = EntriesService_1 = class EntriesService {
    constructor(prisma, transactions, hidden) {
        this.prisma = prisma;
        this.transactions = transactions;
        this.hidden = hidden;
        this.log = new common_1.Logger(EntriesService_1.name);
    }
    async prepare(dto, user) {
        await this.check(dto, user);
        const hash = (0, entry_rules_1.entryHash)(dto);
        const now = new Date();
        const same = await this.prisma.pendingEntry.findFirst({ where: { userId: user.intId, hash, status: 'PENDING', expiresAt: { gt: now } } });
        const entry = same ?? await this.prisma.pendingEntry.create({
            data: { userId: user.intId, payload: dto, hash, expiresAt: new Date(now.getTime() + mcp_config_1.ENTRY_MS) },
        });
        return {
            status: 'لم تُسجَّل بعد. تُسجَّل فقط عندما يفتح المستخدم الرابط ويضغط «تم» داخل دفاتر',
            entryId: entry.uid,
            confirmUrl: `${(0, mcp_config_1.webUrl)()}/confirm/${entry.uid}`,
            ...(same ? { note: 'هذه الحركة مجهّزة من قبل ولم تُؤكد. هذا رابطها نفسه' } : {}),
            summary: await this.describe(dto),
        };
    }
    async view(uid, user) {
        const e = await this.own(uid, user);
        return { id: e.uid, state: (0, entry_rules_1.stateOf)(e), expiresAt: e.expiresAt, createdAt: e.createdAt, ...(await this.describe(e.payload)) };
    }
    async cancel(uid, user) {
        await this.own(uid, user);
        const r = await this.prisma.pendingEntry.updateMany({ where: { uid, status: 'PENDING' }, data: { status: 'CANCELLED' } });
        if (!r.count)
            throw await this.closed(uid);
        return { state: 'cancelled' };
    }
    async confirm(uid, user) {
        const entry = await this.own(uid, user);
        const dto = entry.payload;
        if ((0, entry_rules_1.stateOf)(entry) !== 'pending')
            throw await this.closed(uid);
        await this.check(dto, user);
        const claimed = await this.prisma.pendingEntry.updateMany({
            where: { uid, status: 'PENDING', expiresAt: { gt: new Date() } }, data: { status: 'POSTING' },
        });
        if (!claimed.count)
            throw await this.closed(uid);
        let tx;
        try {
            tx = await this.transactions.post(dto, { ...user, via: 'من Claude' });
        }
        catch (e) {
            if (e instanceof common_1.HttpException || e instanceof client_1.Prisma.PrismaClientKnownRequestError) {
                await this.prisma.pendingEntry.update({ where: { uid }, data: { status: 'PENDING' } });
                throw e;
            }
            this.log.error(`entry ${uid}: outcome unknown: ${e?.message}`);
            throw await this.closed(uid);
        }
        await this.prisma.pendingEntry.update({ where: { uid }, data: { status: 'POSTED', txUid: tx?.uid ?? null } });
        return { state: 'posted' };
    }
    async own(uid, user) {
        const e = await this.prisma.pendingEntry.findUnique({ where: { uid } });
        if (!e || e.userId !== user.intId)
            throw new common_1.NotFoundException('الحركة غير موجودة، أو جهّزها مستخدم آخر');
        return e;
    }
    async closed(uid) {
        const e = await this.prisma.pendingEntry.findUniqueOrThrow({ where: { uid } });
        return new common_1.ConflictException({
            posted: 'هذه الحركة مسجلة بالفعل',
            cancelled: 'هذه الحركة ملغاة',
            expired: 'انتهت مهلة تأكيد هذه الحركة. اطلب من Claude تجهيزها مرة أخرى',
            posting: 'التسجيل لم يكتمل أو نتيجته غير معروفة. راجع حركة الخزنة قبل إعادة التسجيل',
            pending: 'لم تُسجَّل الحركة. حاول مرة أخرى',
        }[(0, entry_rules_1.stateOf)(e)]);
    }
    async check(dto, user) {
        if (!(0, entry_rules_1.mayPost)(dto.type, user))
            throw new common_1.ForbiddenException('ليس لديك صلاحية تسجيل هذا النوع من الحركات');
        if (!(dto.amount > 0))
            throw new common_1.BadRequestException('المبلغ غير صحيح');
        const { party, treasury, treasury2, warehouse, category } = await this.refs(dto);
        if (!treasury)
            throw new common_1.BadRequestException('الخزنة غير موجودة');
        if (!user.admin && user.treasuryIds.length && !user.treasuryIds.includes(treasury.uid)) {
            throw new common_1.ForbiddenException('غير مصرح لك بالتعامل مع هذه الخزنة');
        }
        const role = (0, entry_rules_1.roleFor)(dto);
        if (role) {
            if (!party || party.hidden || (await this.hidden.of(user)).uid(party.uid))
                throw new common_1.BadRequestException('الحساب غير موجود');
            if (party.role !== role)
                throw new common_1.BadRequestException(ROLE_ERROR[role]);
            const priced = dto.type === transactions_dto_1.EntryType.COLLECT || dto.type === transactions_dto_1.EntryType.PAY_SUPPLIER;
            const same = await this.transactions.checkPartyTreasury(party.uid, treasury.uid, priced);
            if (!same)
                await (0, agent_rate_1.requireAgentRate)(this.prisma, new Date(dto.date));
        }
        if (dto.type === transactions_dto_1.EntryType.TRANSFER) {
            if (!treasury2)
                throw new common_1.BadRequestException('الخزنة المستلمة غير موجودة');
            if (treasury2.uid === treasury.uid)
                throw new common_1.BadRequestException('لا يمكن التحويل إلى نفس الخزنة');
            if (treasury2.currency !== treasury.currency)
                await (0, agent_rate_1.requireAgentRate)(this.prisma, new Date(dto.date));
        }
        if (dto.cashTarget === 'warehouse' && !warehouse)
            throw new common_1.BadRequestException('اختر المخزن');
        if (dto.cashTarget === 'external' && !category)
            throw new common_1.BadRequestException('اختر بند المصروف الخارجي');
        if (dto.categoryId) {
            if (!category || category.hidden)
                throw new common_1.BadRequestException('بند المصروف غير موجود');
            if ((0, cartons_account_1.isCartonName)(category.name))
                throw new common_1.BadRequestException('الكراتين والشفتنة تُسجَّل من شاشتها في دفاتر');
            if (category.group !== (dto.cashTarget === 'external' ? 'EXTERNAL' : 'WAREHOUSE')) {
                throw new common_1.BadRequestException('بند المصروف لا يخص هذه الجهة');
            }
        }
    }
    async refs(dto) {
        const by = (uid) => ({ where: { uid: uid } });
        const [party, treasury, treasury2, warehouse, category] = await Promise.all([
            dto.partyId ? this.prisma.party.findUnique(by(dto.partyId)) : null,
            dto.treasuryId ? this.prisma.treasuryAccount.findUnique(by(dto.treasuryId)) : null,
            dto.treasuryId2 ? this.prisma.treasuryAccount.findUnique(by(dto.treasuryId2)) : null,
            dto.warehouseId ? this.prisma.warehouse.findUnique(by(dto.warehouseId)) : null,
            dto.categoryId ? this.prisma.expenseCategory.findUnique(by(dto.categoryId)) : null,
        ]);
        return { party, treasury, treasury2, warehouse, category };
    }
    async describe(dto) {
        const { party, treasury, treasury2, warehouse, category } = await this.refs(dto);
        const out = dto.type === transactions_dto_1.EntryType.PAY_SUPPLIER || (dto.type === transactions_dto_1.EntryType.CASH && dto.cashDir !== 'in');
        const title = {
            [transactions_dto_1.EntryType.COLLECT]: 'تحصيل من عميل',
            [transactions_dto_1.EntryType.PAY_SUPPLIER]: 'دفع لمورد',
            [transactions_dto_1.EntryType.CASH]: out ? 'صرف نقدية' : 'توريد نقدية',
            [transactions_dto_1.EntryType.TRANSFER]: 'تحويل بين الخزن',
        }[dto.type] ?? 'حركة';
        const currency = party?.currency ?? treasury?.currency ?? 'EGP';
        const other = dto.type === transactions_dto_1.EntryType.TRANSFER ? treasury2?.currency : treasury?.currency;
        let exchange = null;
        if (other && other !== currency) {
            const rate = (0, usd_fifo_1.rateAtDate)(await (0, agent_rate_1.agentRates)(this.prisma), new Date(dto.date));
            if (rate)
                exchange = { rate, amount: round(other === 'USD' ? dto.amount / rate : dto.amount * rate), currency: other };
        }
        return {
            title, direction: dto.type === transactions_dto_1.EntryType.TRANSFER ? 'move' : out ? 'out' : 'in',
            amount: dto.amount, currency, exchange, date: dto.date.slice(0, 10),
            target: dto.cashTarget ? TARGET_AR[dto.cashTarget] : null,
            account: party?.name ?? null, treasury: treasury?.name ?? null, toTreasury: treasury2?.name ?? null,
            warehouse: warehouse?.name ?? null, category: category?.name ?? null, note: dto.note ?? null,
        };
    }
};
exports.EntriesService = EntriesService;
exports.EntriesService = EntriesService = EntriesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        transactions_service_1.TransactionsService,
        hidden_parties_1.HiddenParties])
], EntriesService);
//# sourceMappingURL=entries.service.js.map