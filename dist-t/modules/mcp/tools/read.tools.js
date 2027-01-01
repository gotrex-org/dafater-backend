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
exports.ReadTools = void 0;
const common_1 = require("@nestjs/common");
const zod_1 = require("zod");
const invoices_service_1 = require("../../invoices/invoices.service");
const manifests_service_1 = require("../../manifests/manifests.service");
const drivers_service_1 = require("../../drivers/drivers.service");
const parties_service_1 = require("../../parties/parties.service");
const products_service_1 = require("../../products/products.service");
const treasury_service_1 = require("../../treasury/treasury.service");
const hidden_parties_1 = require("./hidden-parties");
const tool_1 = require("./tool");
const ROLE_AR = {
    CLIENT: 'عميل', SUPPLIER: 'مورد', AGENT: 'صاحب عمولة', PERSON: 'صاحب عهدة', CLEARANCE: 'مخلص جمركي', CONTRACTOR: 'مقاول نقل',
};
const ROLES = Object.keys(ROLE_AR);
const MOVE_AR = {
    SALE: 'بيع', PURCHASE: 'شراء', SALE_RETURN: 'مرتجع بيع', PURCHASE_RETURN: 'مرتجع شراء',
    ADJUSTMENT_IN: 'تسوية بالزيادة', ADJUSTMENT_OUT: 'تسوية بالنقص', LOAN: 'إعارة', LOAN_RETURN: 'رجوع إعارة',
};
let ReadTools = class ReadTools {
    constructor(parties, invoices, treasury, products, manifests, drivers, hidden) {
        this.parties = parties;
        this.invoices = invoices;
        this.treasury = treasury;
        this.products = products;
        this.manifests = manifests;
        this.drivers = drivers;
        this.hidden = hidden;
    }
    tools() {
        return [...this.partyTools(), ...this.invoiceTools(), ...this.treasuryTools(), ...this.productTools(), ...this.shippingTools()];
    }
    partyTools() {
        const views = ['ledger', 'settings', 'invoices', 'entry'];
        return [
            (0, tool_1.tool)({
                name: 'search_accounts', title: 'بحث في الحسابات', views,
                description: 'بحث عن عميل أو مورد أو أي حساب بالاسم، مع رصيده الحالي. قد يرجع أكثر من اسم متشابه: اسأل المستخدم أيهم يقصد ولا تختر بنفسك.',
                input: { search: tool_1.search, role: zod_1.z.enum(ROLES).optional().describe('CLIENT عميل، SUPPLIER مورد، AGENT عمولة، PERSON عهدة، CLEARANCE مخلص، CONTRACTOR مقاول'), ...tool_1.paging },
                run: async (a, user) => {
                    const r = await this.parties.findAll({ search: a.search, page: a.page, pageSize: tool_1.MAX_ROWS }, a.role, false, user);
                    return (0, tool_1.listed)(r.data.filter((p) => p.role !== 'PARTNER' || user.isPrimary).map((p) => ({
                        id: p.uid, name: p.name, role: ROLE_AR[p.role] ?? p.role, balance: (0, tool_1.balance)(p.balance, p.currency),
                        lastActivity: (0, tool_1.ymd)(p.lastActivity), linkedAccount: (p.linkedParty ?? p.linkedFrom)?.name ?? null,
                    })), r.meta.total, a.page);
                },
            }),
            (0, tool_1.tool)({
                name: 'get_account_statement', title: 'كشف حساب', views,
                description: 'كشف حساب طرف واحد: الرصيد الافتتاحي للفترة والحركات (الأحدث أولاً) والرصيد الختامي. debit = عليه، credit = له.',
                input: { accountId: (0, tool_1.id)('الحساب'), ...tool_1.period, ...tool_1.paging },
                run: async (a, user) => {
                    const s = await this.parties.ledger(a.accountId, a.from, a.to, user);
                    if (s.party.role === 'PARTNER' && !user.isPrimary)
                        throw new common_1.ForbiddenException('هذا الحساب غير متاح لك');
                    const cur = s.party.currency;
                    return {
                        account: s.party.name, role: ROLE_AR[s.party.role] ?? s.party.role,
                        linkedAccount: s.linkedParty?.name ?? null,
                        opening: (0, tool_1.balance)(s.opening, cur), closing: (0, tool_1.balance)(s.balance, cur),
                        ...(s.balanceEgp !== undefined ? { closingInEgp: (0, tool_1.balance)(s.balanceEgp) } : {}),
                        ...(0, tool_1.pageOf)(s.rows, a.page, (r) => ({
                            date: (0, tool_1.ymd)(r.date), type: r.type, note: r.note ?? null, debit: (0, tool_1.round)(r.debit), credit: (0, tool_1.round)(r.credit),
                            balance: (0, tool_1.balance)(r.balance, cur), invoiceId: r.invoiceUid,
                        })),
                    };
                },
            }),
        ];
    }
    invoiceTools() {
        const views = ['invoices'];
        const head = (v) => {
            const items = v.items.reduce((n, i) => n + i.qty * i.price, 0);
            const charges = (v.charges ?? []).reduce((n, c) => n + (c.qty ?? 1) * c.price, 0);
            return {
                id: v.uid, no: v.no, kind: v.kind === 'SALE' ? 'بيع' : 'شراء', date: (0, tool_1.ymd)(v.date), account: v.party?.name, currency: v.currency,
                itemsTotal: (0, tool_1.round)(items), chargesTotal: (0, tool_1.round)(charges), discount: (0, tool_1.round)(v.discount), paid: (0, tool_1.round)(v.paid),
                state: v.fake ? 'وهمية' : v.pending ? 'معلقة' : 'مرحّلة', warehouse: v.warehouse?.name ?? null,
            };
        };
        return [
            (0, tool_1.tool)({
                name: 'list_invoices', title: 'الفواتير', views,
                description: 'فواتير البيع والشراء، الأحدث أولاً، بدون المؤرشفة. البحث برقم الفاتورة أو اسم الحساب. الفاتورة الوهمية أو المعلقة لا تدخل الحسابات.',
                input: { search: tool_1.search, kind: zod_1.z.enum(['SALE', 'PURCHASE']).optional().describe('SALE بيع، PURCHASE شراء'), accountId: (0, tool_1.id)('الحساب').optional(), ...tool_1.period, ...tool_1.paging },
                run: async (a, user) => {
                    const hidden = await this.hidden.of(user);
                    const r = await this.invoices.findAll({ search: a.search, from: a.from, to: a.to, page: a.page, pageSize: tool_1.MAX_ROWS }, a.kind, a.accountId);
                    const rows = r.data.filter((v) => !hidden.uid(v.party?.uid));
                    return {
                        ...(0, tool_1.listed)(rows.map(head), r.meta.total, a.page),
                        ...(rows.length < r.data.length ? { hidden: 'توجد فواتير لحسابات غير متاحة لك، ولم تُعرض' } : {}),
                    };
                },
            }),
            (0, tool_1.tool)({
                name: 'get_invoice', title: 'تفاصيل فاتورة', views,
                description: 'فاتورة واحدة بأصنافها وكمياتها وأسعارها وبنود الشحن عليها.',
                input: { invoiceId: (0, tool_1.id)('الفاتورة') },
                run: async (a, user) => {
                    const v = await this.invoices.findOne(a.invoiceId);
                    if ((await this.hidden.of(user)).uid(v.party?.uid))
                        throw new common_1.ForbiddenException('هذا الحساب غير متاح لك');
                    return {
                        ...head(v), note: v.note ?? null,
                        items: v.items.map((i) => ({ product: i.product?.name, qty: i.qty, price: i.price, total: (0, tool_1.round)(i.qty * i.price) })),
                        charges: (v.charges ?? []).map((c) => ({ name: c.chargeType?.name, qty: c.qty ?? 1, price: c.price, total: (0, tool_1.round)((c.qty ?? 1) * c.price) })),
                    };
                },
            }),
        ];
    }
    treasuryTools() {
        return [
            (0, tool_1.tool)({
                name: 'list_treasuries', title: 'الخزن وأرصدتها', views: ['treasury', 'entry', 'invoices', 'settings'],
                description: 'الخزن المتاحة للمستخدم ورصيد كل خزنة الآن بعملتها. لا تجمع خزنة بالجنيه مع خزنة بالدولار.',
                input: {},
                run: async (_a, user) => {
                    const r = await this.treasury.findAll({ all: 'true' }, user);
                    return { rows: r.data.map((t) => ({ id: t.uid, name: t.name, currency: t.currency, balance: (0, tool_1.round)(t.balance) })) };
                },
            }),
            (0, tool_1.tool)({
                name: 'list_treasury_movements', title: 'حركة الخزن', views: ['treasury'],
                description: 'حركات الخزن، الأحدث إدخالاً أولاً. cashIn دخل الخزنة، cashOut خرج منها. balanceAfter يظهر عند اختيار خزنة واحدة.',
                input: { treasuryId: (0, tool_1.id)('الخزنة').optional(), search: tool_1.search, ...tool_1.period, ...tool_1.paging },
                run: async (a, user) => {
                    const hidden = await this.hidden.of(user);
                    const r = await this.treasury.movements({ treasuryId: a.treasuryId, search: a.search, from: a.from, to: a.to, page: a.page, pageSize: tool_1.MAX_ROWS }, user);
                    return (0, tool_1.listed)(r.data.map((t) => ({
                        date: (0, tool_1.ymd)(t.date), type: t.type, account: hidden.name(t.party?.name ?? null), category: t.category?.name ?? null,
                        treasury: t.treasury?.name ?? null, currency: t.treasury?.currency ?? null,
                        cashIn: (0, tool_1.round)(t.cashIn), cashOut: (0, tool_1.round)(t.cashOut),
                        ...(t.treasury2 ? { toTreasury: t.treasury2.name, received: (0, tool_1.round)(t.cashIn2), receivedCurrency: t.treasury2.currency } : {}),
                        ...(a.treasuryId ? { balanceAfter: (0, tool_1.round)(t.balance) } : {}),
                        note: hidden.uid(t.party?.uid) ? null : t.note ?? null, by: t.createdBy?.name ?? null,
                    })), r.meta.total, a.page);
                },
            }),
        ];
    }
    productTools() {
        const views = ['inventory', 'invoices', 'settings', 'entry'];
        return [
            (0, tool_1.tool)({
                name: 'search_products', title: 'بحث في الأصناف', views,
                description: 'بحث عن صنف بالاسم. للكمية الموجودة وحركة الصنف استخدم get_product.',
                input: { search: tool_1.search, ...tool_1.paging },
                run: async (a) => {
                    const r = await this.products.findAll({ search: a.search, page: a.page, pageSize: tool_1.MAX_ROWS });
                    return (0, tool_1.listed)(r.data.map((p) => ({ id: p.uid, name: p.name, unit: p.unit ?? null })), r.meta.total, a.page);
                },
            }),
            (0, tool_1.tool)({
                name: 'get_product', title: 'رصيد صنف وحركته', views,
                description: 'الكمية الموجودة من الصنف في كل المخازن الآن، وحركاته الأحدث أولاً. السعر بعملة الفاتورة.',
                input: { productId: (0, tool_1.id)('الصنف'), ...tool_1.paging },
                run: async (a, user) => {
                    const p = await this.products.findOne(a.productId);
                    if (!p)
                        throw new common_1.NotFoundException('الصنف غير موجود');
                    const [stock, moves, hidden] = await Promise.all([this.products.stock(a.productId), this.products.movements(a.productId), this.hidden.of(user)]);
                    return {
                        product: p.name, unit: p.unit ?? null, onHand: stock.onHand,
                        ...(0, tool_1.pageOf)(moves, a.page, (m) => ({
                            date: (0, tool_1.ymd)(m.date), type: MOVE_AR[m.kind] ?? 'بيع خارجي', account: hidden.name(m.party), warehouse: m.warehouse,
                            invoiceNo: m.no || null, qty: m.qty, price: m.price, currency: m.currency, balanceAfter: m.balance,
                        })),
                    };
                },
            }),
        ];
    }
    shippingTools() {
        return [
            (0, tool_1.tool)({
                name: 'list_vehicle_manifests', title: 'كشوفات العربيات', views: ['manifests'],
                description: 'كشوفات العربيات، الأحدث أولاً. البحث برقم الكشف أو العميل أو السائق أو رقم العربية.',
                input: { search: tool_1.search, ...tool_1.period, ...tool_1.paging },
                run: async (a, user) => {
                    const hidden = await this.hidden.of(user);
                    const r = await this.manifests.findAll({ search: a.search, from: a.from, to: a.to, page: a.page, pageSize: tool_1.MAX_ROWS });
                    return (0, tool_1.listed)(r.data.map((m) => ({
                        id: m.uid, no: m.no, date: (0, tool_1.ymd)(m.date), client: hidden.name(m.clientName), driver: m.driverName, vehicleNo: m.vehicleNo,
                        invoiceNo: m.invoice?.no ?? null, arrived: (m.driverTrips ?? []).some((t) => t.arrivalDate),
                        items: m.items.map((i) => ({ name: i.name, qty: i.qty })),
                    })), r.meta.total, a.page);
                },
            }),
            (0, tool_1.tool)({
                name: 'search_drivers', title: 'السائقون', views: ['settings', 'manifests', 'driver-trips'],
                description: 'بيانات السائقين وعربياتهم والمتبقي من السلف على كل سائق.',
                input: { search: tool_1.search, ...tool_1.paging },
                run: async (a) => {
                    const r = await this.drivers.findAll({ search: a.search, page: a.page, pageSize: tool_1.MAX_ROWS });
                    return (0, tool_1.listed)(r.data.map((d) => ({
                        name: d.name, phone: d.phone ?? null, vehicleNo: d.vehicleNo ?? null, trailerNo: d.trailerNo ?? null,
                        outstandingAdvance: (0, tool_1.round)(d.outstandingAdvance), currency: 'EGP',
                    })), r.meta.total, a.page);
                },
            }),
        ];
    }
};
exports.ReadTools = ReadTools;
exports.ReadTools = ReadTools = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [parties_service_1.PartiesService,
        invoices_service_1.InvoicesService,
        treasury_service_1.TreasuryService,
        products_service_1.ProductsService,
        manifests_service_1.ManifestsService,
        drivers_service_1.DriversService,
        hidden_parties_1.HiddenParties])
], ReadTools);
//# sourceMappingURL=read.tools.js.map