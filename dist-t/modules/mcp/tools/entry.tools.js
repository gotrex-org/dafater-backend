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
exports.EntryTools = void 0;
const common_1 = require("@nestjs/common");
const zod_1 = require("zod");
const local_day_1 = require("../../../common/local-day");
const cartons_account_1 = require("../../../common/cartons-account");
const prisma_service_1 = require("../../../prisma/prisma.service");
const transactions_dto_1 = require("../../transactions/dto/transactions.dto");
const entry_rules_1 = require("../entries/entry-rules");
const entries_service_1 = require("../entries/entries.service");
const tool_1 = require("./tool");
const RULE = 'لا تسجّل شيئاً: تجهّز الحركة وترجع رابط تأكيد يفتحه المستخدم في دفاتر. أعطه الرابط والملخص، ولا تقل إن الحركة سُجّلت. لو كان الاسم متشابهاً أو ناقصاً اسأل المستخدم أولاً.';
const amount = zod_1.z.number().positive().max(1e12);
const common = {
    date: tool_1.day.optional().describe('تاريخ الحركة، والافتراضي اليوم'),
    note: zod_1.z.string().max(500).optional().describe('بيان الحركة كما قاله المستخدم'),
};
let EntryTools = class EntryTools {
    constructor(entries, prisma) {
        this.entries = entries;
        this.prisma = prisma;
    }
    tools() {
        const views = ['entry'];
        const date = (d) => d ?? (0, local_day_1.localDayOf)(new Date());
        return [
            (0, tool_1.tool)({
                name: 'get_entry_options', title: 'خيارات تسجيل الحركات', views,
                description: 'المخازن وبنود المصاريف وأسماء كل الخزن (للخزنة المستلمة في التحويل)، بمعرّفاتها. استخدمها قبل تجهيز حركة على مخزن أو بند.',
                input: {},
                run: async () => {
                    const [warehouses, categories, treasuries] = await Promise.all([
                        this.prisma.warehouse.findMany({ select: { uid: true, name: true }, orderBy: { name: 'asc' } }),
                        this.prisma.expenseCategory.findMany({ where: { hidden: false }, select: { uid: true, name: true, group: true }, orderBy: { name: 'asc' } }),
                        this.prisma.treasuryAccount.findMany({ select: { uid: true, name: true, currency: true }, orderBy: { name: 'asc' } }),
                    ]);
                    const cats = (g) => categories.filter((c) => c.group === g && !(0, cartons_account_1.isCartonName)(c.name)).map((c) => ({ id: c.uid, name: c.name }));
                    return {
                        warehouses: warehouses.map((w) => ({ id: w.uid, name: w.name })),
                        warehouseCategories: cats('WAREHOUSE'), externalCategories: cats('EXTERNAL'),
                        transferDestinations: treasuries.map((t) => ({ id: t.uid, name: t.name, currency: t.currency })),
                    };
                },
            }),
            (0, tool_1.tool)({
                name: 'prepare_collection', title: 'تجهيز تحصيل من عميل', views, also: entry_rules_1.PERM[transactions_dto_1.EntryType.COLLECT], prepares: true,
                description: `تحصيل مبلغ من عميل إلى خزنة. المبلغ بعملة حساب العميل. ${RULE}`,
                input: { accountId: (0, tool_1.id)('العميل'), treasuryId: (0, tool_1.id)('الخزنة'), amount, ...common },
                run: (a, user) => this.entries.prepare({
                    type: transactions_dto_1.EntryType.COLLECT, date: date(a.date), amount: a.amount, partyId: a.accountId, treasuryId: a.treasuryId, note: a.note,
                }, user),
            }),
            (0, tool_1.tool)({
                name: 'prepare_supplier_payment', title: 'تجهيز دفع لمورد', views, also: entry_rules_1.PERM[transactions_dto_1.EntryType.PAY_SUPPLIER], prepares: true,
                description: `دفع مبلغ لمورد من خزنة. المبلغ بعملة حساب المورد. ${RULE}`,
                input: { accountId: (0, tool_1.id)('المورد'), treasuryId: (0, tool_1.id)('الخزنة'), amount, ...common },
                run: (a, user) => this.entries.prepare({
                    type: transactions_dto_1.EntryType.PAY_SUPPLIER, date: date(a.date), amount: a.amount, partyId: a.accountId, treasuryId: a.treasuryId, note: a.note,
                }, user),
            }),
            (0, tool_1.tool)({
                name: 'prepare_cash_entry', title: 'تجهيز صرف أو توريد نقدية', views, also: entry_rules_1.PERM[transactions_dto_1.EntryType.CASH], prepares: true,
                description: `صرف (out: خروج من الخزنة) أو توريد (in: دخول إليها). الجهات: client عميل، supplier مورد، custody عهدة لشخص موجود (الثلاثة تحتاج accountId)، warehouse مصروف مخزن (يحتاج warehouseId)، external مصروف خارجي (يحتاج categoryId)، settlement تسوية نقدية. البضاعة والشحن والتحميل والكراتين وتسوية الحساب من شاشات دفاتر فقط. ${RULE}`,
                input: {
                    direction: zod_1.z.enum(['out', 'in']), target: zod_1.z.enum(entry_rules_1.CASH_TARGETS), treasuryId: (0, tool_1.id)('الخزنة'), amount,
                    accountId: (0, tool_1.id)('الحساب').optional(), warehouseId: (0, tool_1.id)('المخزن').optional(), categoryId: (0, tool_1.id)('بند المصروف').optional(), ...common,
                },
                run: (a, user) => {
                    const onAccount = ['client', 'supplier', 'custody'].includes(a.target);
                    const onCategory = ['warehouse', 'external'].includes(a.target);
                    return this.entries.prepare({
                        type: transactions_dto_1.EntryType.CASH, date: date(a.date), amount: a.amount, cashDir: a.direction, cashTarget: a.target,
                        treasuryId: a.treasuryId, note: a.note,
                        partyId: onAccount ? a.accountId : undefined,
                        warehouseId: a.target === 'warehouse' ? a.warehouseId : undefined,
                        categoryId: onCategory ? a.categoryId : undefined,
                    }, user);
                },
            }),
            (0, tool_1.tool)({
                name: 'prepare_treasury_transfer', title: 'تجهيز تحويل بين الخزن', views, also: entry_rules_1.PERM[transactions_dto_1.EntryType.TRANSFER], prepares: true,
                description: `تحويل من خزنة إلى خزنة. المبلغ بعملة الخزنة المحوّل منها، واختلاف العملة بسعر الوكيل في تاريخ الحركة. ${RULE}`,
                input: { fromTreasuryId: (0, tool_1.id)('الخزنة المحوّل منها'), toTreasuryId: (0, tool_1.id)('الخزنة المستلمة'), amount, ...common },
                run: (a, user) => this.entries.prepare({
                    type: transactions_dto_1.EntryType.TRANSFER, date: date(a.date), amount: a.amount, treasuryId: a.fromTreasuryId, treasuryId2: a.toTreasuryId, note: a.note,
                }, user),
            }),
            (0, tool_1.tool)({
                name: 'get_prepared_entry', title: 'حالة حركة مجهّزة', views,
                description: 'هل أكد المستخدم الحركة المجهّزة؟ pending بانتظار التأكيد، posted سُجّلت، cancelled أُلغيت، expired انتهت مهلتها، posting نتيجتها غير معروفة وتُراجع حركة الخزنة.',
                input: { entryId: (0, tool_1.id)('الحركة المجهّزة') },
                run: (a, user) => this.entries.view(a.entryId, user),
            }),
        ];
    }
};
exports.EntryTools = EntryTools;
exports.EntryTools = EntryTools = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [entries_service_1.EntriesService, prisma_service_1.PrismaService])
], EntryTools);
//# sourceMappingURL=entry.tools.js.map