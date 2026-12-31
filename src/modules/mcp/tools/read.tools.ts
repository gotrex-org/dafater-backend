import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceKind, PartyRole } from '@prisma/client';
import { z } from 'zod';
import { InvoicesService } from '../../invoices/invoices.service';
import { ManifestsService } from '../../manifests/manifests.service';
import { DriversService } from '../../drivers/drivers.service';
import { PartiesService } from '../../parties/parties.service';
import { ProductsService } from '../../products/products.service';
import { TreasuryService } from '../../treasury/treasury.service';
import { HiddenParties } from './hidden-parties';
import { MAX_ROWS, McpTool, balance, id, listed, pageOf, paging, period, round, search, tool, ymd } from './tool';

const ROLE_AR: Partial<Record<PartyRole, string>> = {
  CLIENT: 'عميل', SUPPLIER: 'مورد', AGENT: 'صاحب عمولة', PERSON: 'صاحب عهدة', CLEARANCE: 'مخلص جمركي', CONTRACTOR: 'مقاول نقل',
};
const ROLES = Object.keys(ROLE_AR) as [string, ...string[]];
const MOVE_AR: Record<string, string> = {
  SALE: 'بيع', PURCHASE: 'شراء', SALE_RETURN: 'مرتجع بيع', PURCHASE_RETURN: 'مرتجع شراء',
  ADJUSTMENT_IN: 'تسوية بالزيادة', ADJUSTMENT_OUT: 'تسوية بالنقص', LOAN: 'إعارة', LOAN_RETURN: 'رجوع إعارة',
};

@Injectable()
export class ReadTools {
  constructor(
    private parties: PartiesService,
    private invoices: InvoicesService,
    private treasury: TreasuryService,
    private products: ProductsService,
    private manifests: ManifestsService,
    private drivers: DriversService,
    private hidden: HiddenParties,
  ) {}

  tools(): McpTool[] {
    return [...this.partyTools(), ...this.invoiceTools(), ...this.treasuryTools(), ...this.productTools(), ...this.shippingTools()];
  }

  private partyTools() {
    const views = ['ledger', 'settings', 'invoices', 'entry'];
    return [
      tool({
        name: 'search_accounts', title: 'بحث في الحسابات', views,
        description: 'بحث عن عميل أو مورد أو أي حساب بالاسم، مع رصيده الحالي. قد يرجع أكثر من اسم متشابه: اسأل المستخدم أيهم يقصد ولا تختر بنفسك.',
        input: { search, role: z.enum(ROLES).optional().describe('CLIENT عميل، SUPPLIER مورد، AGENT عمولة، PERSON عهدة، CLEARANCE مخلص، CONTRACTOR مقاول'), ...paging },
        run: async (a, user) => {
          const r = await this.parties.findAll({ search: a.search, page: a.page, pageSize: MAX_ROWS }, a.role as PartyRole, false, user);
          return listed(r.data.filter((p: any) => p.role !== 'PARTNER' || user.isPrimary).map((p: any) => ({
            id: p.uid, name: p.name, role: ROLE_AR[p.role as PartyRole] ?? p.role, balance: balance(p.balance, p.currency),
            lastActivity: ymd(p.lastActivity), linkedAccount: (p.linkedParty ?? p.linkedFrom)?.name ?? null,
          })), r.meta.total, a.page);
        },
      }),
      tool({
        name: 'get_account_statement', title: 'كشف حساب', views,
        description: 'كشف حساب طرف واحد: الرصيد الافتتاحي للفترة والحركات (الأحدث أولاً) والرصيد الختامي. debit = عليه، credit = له.',
        input: { accountId: id('الحساب'), ...period, ...paging },
        run: async (a, user) => {
          const s: any = await this.parties.ledger(a.accountId, a.from, a.to, user);
          // حسابات التصفية للمالك فقط، كما في البرنامج
          if (s.party.role === 'PARTNER' && !user.isPrimary) throw new ForbiddenException('هذا الحساب غير متاح لك');
          const cur = s.party.currency;
          return {
            account: s.party.name, role: ROLE_AR[s.party.role as PartyRole] ?? s.party.role,
            linkedAccount: s.linkedParty?.name ?? null,
            opening: balance(s.opening, cur), closing: balance(s.balance, cur),
            ...(s.balanceEgp !== undefined ? { closingInEgp: balance(s.balanceEgp) } : {}),
            ...pageOf(s.rows as any[], a.page, (r) => ({
              date: ymd(r.date), type: r.type, note: r.note ?? null, debit: round(r.debit), credit: round(r.credit),
              balance: balance(r.balance, cur), invoiceId: r.invoiceUid,
            })),
          };
        },
      }),
    ];
  }

  private invoiceTools() {
    const views = ['invoices'];
    const head = (v: any) => {
      const items = v.items.reduce((n: number, i: any) => n + i.qty * i.price, 0);
      const charges = (v.charges ?? []).reduce((n: number, c: any) => n + (c.qty ?? 1) * c.price, 0);
      return {
        id: v.uid, no: v.no, kind: v.kind === 'SALE' ? 'بيع' : 'شراء', date: ymd(v.date), account: v.party?.name, currency: v.currency,
        itemsTotal: round(items), chargesTotal: round(charges), discount: round(v.discount), paid: round(v.paid),
        state: v.fake ? 'وهمية' : v.pending ? 'معلقة' : 'مرحّلة', warehouse: v.warehouse?.name ?? null,
      };
    };
    return [
      tool({
        name: 'list_invoices', title: 'الفواتير', views,
        description: 'فواتير البيع والشراء، الأحدث أولاً، بدون المؤرشفة. البحث برقم الفاتورة أو اسم الحساب. الفاتورة الوهمية أو المعلقة لا تدخل الحسابات.',
        input: { search, kind: z.enum(['SALE', 'PURCHASE']).optional().describe('SALE بيع، PURCHASE شراء'), accountId: id('الحساب').optional(), ...period, ...paging },
        run: async (a, user) => {
          const hidden = await this.hidden.of(user);
          const r = await this.invoices.findAll({ search: a.search, from: a.from, to: a.to, page: a.page, pageSize: MAX_ROWS }, a.kind as InvoiceKind, a.accountId);
          const rows = (r.data as any[]).filter((v) => !hidden.uid(v.party?.uid));
          return {
            ...listed(rows.map(head), r.meta.total, a.page),
            ...(rows.length < r.data.length ? { hidden: 'توجد فواتير لحسابات غير متاحة لك، ولم تُعرض' } : {}),
          };
        },
      }),
      tool({
        name: 'get_invoice', title: 'تفاصيل فاتورة', views,
        description: 'فاتورة واحدة بأصنافها وكمياتها وأسعارها وبنود الشحن عليها.',
        input: { invoiceId: id('الفاتورة') },
        run: async (a, user) => {
          const v: any = await this.invoices.findOne(a.invoiceId);
          if ((await this.hidden.of(user)).uid(v.party?.uid)) throw new ForbiddenException('هذا الحساب غير متاح لك');
          return {
            ...head(v), note: v.note ?? null,
            items: v.items.map((i: any) => ({ product: i.product?.name, qty: i.qty, price: i.price, total: round(i.qty * i.price) })),
            charges: (v.charges ?? []).map((c: any) => ({ name: c.chargeType?.name, qty: c.qty ?? 1, price: c.price, total: round((c.qty ?? 1) * c.price) })),
          };
        },
      }),
    ];
  }

  private treasuryTools() {
    return [
      tool({
        name: 'list_treasuries', title: 'الخزن وأرصدتها', views: ['treasury', 'entry', 'invoices', 'settings'],
        description: 'الخزن المتاحة للمستخدم ورصيد كل خزنة الآن بعملتها. لا تجمع خزنة بالجنيه مع خزنة بالدولار.',
        input: {},
        run: async (_a, user) => {
          const r = await this.treasury.findAll({ all: 'true' }, user);
          return { rows: (r.data as any[]).map((t) => ({ id: t.uid, name: t.name, currency: t.currency, balance: round(t.balance) })) };
        },
      }),
      tool({
        name: 'list_treasury_movements', title: 'حركة الخزن', views: ['treasury'],
        description: 'حركات الخزن، الأحدث إدخالاً أولاً. cashIn دخل الخزنة، cashOut خرج منها. balanceAfter يظهر عند اختيار خزنة واحدة.',
        input: { treasuryId: id('الخزنة').optional(), search, ...period, ...paging },
        run: async (a, user) => {
          const hidden = await this.hidden.of(user);
          const r = await this.treasury.movements({ treasuryId: a.treasuryId, search: a.search, from: a.from, to: a.to, page: a.page, pageSize: MAX_ROWS }, user);
          return listed((r.data as any[]).map((t) => ({
            date: ymd(t.date), type: t.type, account: hidden.name(t.party?.name ?? null), category: t.category?.name ?? null,
            treasury: t.treasury?.name ?? null, currency: t.treasury?.currency ?? null,
            cashIn: round(t.cashIn), cashOut: round(t.cashOut),
            ...(t.treasury2 ? { toTreasury: t.treasury2.name, received: round(t.cashIn2), receivedCurrency: t.treasury2.currency } : {}),
            ...(a.treasuryId ? { balanceAfter: round(t.balance) } : {}),
            note: hidden.uid(t.party?.uid) ? null : t.note ?? null, by: t.createdBy?.name ?? null,
          })), r.meta.total, a.page);
        },
      }),
    ];
  }

  private productTools() {
    const views = ['inventory', 'invoices', 'settings', 'entry'];
    return [
      tool({
        name: 'search_products', title: 'بحث في الأصناف', views,
        description: 'بحث عن صنف بالاسم. للكمية الموجودة وحركة الصنف استخدم get_product.',
        input: { search, ...paging },
        run: async (a) => {
          const r = await this.products.findAll({ search: a.search, page: a.page, pageSize: MAX_ROWS });
          return listed((r.data as any[]).map((p) => ({ id: p.uid, name: p.name, unit: p.unit ?? null })), r.meta.total, a.page);
        },
      }),
      tool({
        name: 'get_product', title: 'رصيد صنف وحركته', views,
        description: 'الكمية الموجودة من الصنف في كل المخازن الآن، وحركاته الأحدث أولاً. السعر بعملة الفاتورة.',
        input: { productId: id('الصنف'), ...paging },
        run: async (a, user) => {
          const p: any = await this.products.findOne(a.productId);
          if (!p) throw new NotFoundException('الصنف غير موجود');
          const [stock, moves, hidden] = await Promise.all([this.products.stock(a.productId), this.products.movements(a.productId), this.hidden.of(user)]);
          return {
            product: p.name, unit: p.unit ?? null, onHand: stock.onHand,
            ...pageOf(moves as any[], a.page, (m) => ({
              date: ymd(m.date), type: MOVE_AR[m.kind] ?? 'بيع خارجي', account: hidden.name(m.party), warehouse: m.warehouse,
              invoiceNo: m.no || null, qty: m.qty, price: m.price, currency: m.currency, balanceAfter: m.balance,
            })),
          };
        },
      }),
    ];
  }

  private shippingTools() {
    return [
      tool({
        name: 'list_vehicle_manifests', title: 'كشوفات العربيات', views: ['manifests'],
        description: 'كشوفات العربيات، الأحدث أولاً. البحث برقم الكشف أو العميل أو السائق أو رقم العربية.',
        input: { search, ...period, ...paging },
        run: async (a, user) => {
          const hidden = await this.hidden.of(user);
          const r = await this.manifests.findAll({ search: a.search, from: a.from, to: a.to, page: a.page, pageSize: MAX_ROWS });
          return listed((r.data as any[]).map((m) => ({
            id: m.uid, no: m.no, date: ymd(m.date), client: hidden.name(m.clientName), driver: m.driverName, vehicleNo: m.vehicleNo,
            invoiceNo: m.invoice?.no ?? null, arrived: (m.driverTrips ?? []).some((t: any) => t.arrivalDate),
            items: m.items.map((i: any) => ({ name: i.name, qty: i.qty })),
          })), r.meta.total, a.page);
        },
      }),
      tool({
        name: 'search_drivers', title: 'السائقون', views: ['settings', 'manifests', 'driver-trips'],
        description: 'بيانات السائقين وعربياتهم والمتبقي من السلف على كل سائق.',
        input: { search, ...paging },
        run: async (a) => {
          const r = await this.drivers.findAll({ search: a.search, page: a.page, pageSize: MAX_ROWS });
          return listed((r.data as any[]).map((d) => ({
            name: d.name, phone: d.phone ?? null, vehicleNo: d.vehicleNo ?? null, trailerNo: d.trailerNo ?? null,
            outstandingAdvance: round(d.outstandingAdvance), currency: 'EGP',
          })), r.meta.total, a.page);
        },
      }),
    ];
  }
}
