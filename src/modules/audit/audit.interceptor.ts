import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';
import { backdateNote } from '../../common/local-day';

const ACTION: Record<string, string> = { POST: 'CREATE', PATCH: 'UPDATE', PUT: 'UPDATE', DELETE: 'DELETE' };
const SKIP = new Set(['auth', 'audit', 'push', 'notifications', 'treasury-closings', 'whatsapp', 'wa-groups', 'mcp', 'claude-entries']);

// UID pattern (cuid / cuid2)
const UID_RE = /^c[a-z0-9]{20,}$/;

// مسارات التصفية متداخلة (settlement/:partnerUid/<قسم>/:uid)، فـ uid المسار
// الذي يقرأه الـ interceptor هو uid الاسم لا uid الكيان المعدَّل. الكيان يُحدَّد
// من مقطع المسار، وإلا سُجّلت حركة رأس مال أو مبلغ للوحدة بلا بيانات.
function settlementSegments(parts: string[]) {
  const segs = parts[0] === 'api' ? parts.slice(1) : parts;
  return { section: segs[2] ?? null, tail: segs[3] ?? null, partnerUid: segs[1] ?? null };
}

async function settlementSnapshot(p: PrismaService, uid: string, parts: string[]) {
  const { section, tail, partnerUid } = settlementSegments(parts);

  // settlement/partners/:uid — حذف الاسم يمسح معه فواتيره المختارة وحركات
  // رأس ماله بالـ cascade، فاللقطة تشملها
  if (partnerUid === 'partners') {
    const row = await p.partner.findUnique({
      where: { uid: section ?? uid },
      include: {
        suppliers: { include: { supplier: { select: { name: true } } } },
        capitalMovements: true,
        vehicles: { include: { invoice: { select: { no: true, kind: true, date: true } } } },
        user: { select: { name: true, username: true } },
      },
    });
    if (!row) return null;
    // الحقول القابلة للمقارنة بنفس أسماء الريسبونس (فالـ diff يطلع نظيفاً)،
    // والباقي بأسماء مختلفة: يُقرأ في اللقطة ولا يظهر كتغيير وهمي كل مرة
    return {
      name: row.name,
      shareBasis: row.shareBasis,
      capital: row.capital,
      cartonExpense: row.cartonExpense,
      shippingEnabled: row.shippingEnabled,
      active: row.active,
      note: row.note,
      supplierNames: row.suppliers.map((s) => s.supplier.name),
      loginUser: row.user ? (row.user.username ?? row.user.name) : null,
      movements: row.capitalMovements.map((m) => ({ date: m.date, amount: m.amount, note: m.note })),
      selectedInvoices: row.vehicles.map((v) => ({
        invoiceNo: v.invoice.no, kind: v.invoice.kind, rate: v.rate, cartons: v.cartons,
      })),
    };
  }

  // settlement/:partner/vehicles[/:invoiceUid] — اختيار الفواتير أو إزالتها
  if (section === 'vehicles' || section === 'vehicles-all') {
    const row = await p.partner.findUnique({
      where: { uid: partnerUid ?? uid },
      include: { vehicles: { include: { invoice: { select: { no: true, kind: true, date: true } } } } },
    });
    if (!row) return null;
    return {
      name: row.name,
      selectedInvoices: row.vehicles.map((v) => ({
        invoiceNo: v.invoice.no, kind: v.invoice.kind, rate: v.rate,
      })),
    };
  }

  // settlement/:partner/trucks[/:invoiceUid] — اختيار العربيات (فواتير شراء) أو إزالتها
  if (section === 'trucks') {
    const row = await p.partner.findUnique({
      where: { uid: partnerUid ?? uid },
      include: { trucks: { include: { invoice: { select: { no: true, date: true } } } } },
    });
    if (!row) return null;
    return {
      name: row.name,
      selectedTrucks: row.trucks.map((t) => ({ invoiceNo: t.invoice.no, date: t.invoice.date })),
    };
  }

  if (section === 'capital') {
    // حركة واحدة بالحذف، وحالة رأس المال كلها بالإضافة (لا uid في الرد)
    if (tail) {
      return p.partnerCapitalMovement.findUnique({
        where: { uid: tail },
        include: { partner: { select: { name: true } }, createdBy: { select: { name: true } } },
      });
    }
    return p.partner.findUnique({
      where: { uid: partnerUid ?? uid },
      select: { name: true, capital: true, capitalMovements: true },
    });
  }

  if (section === 'payments') {
    if (tail) {
      const row = await p.partnerPayment.findUnique({
        where: { uid: tail },
        include: { partner: { select: { name: true } }, createdBy: { select: { name: true } } },
      });
      return row ? { ...row, isPayment: true } : null;
    }
    return p.partner.findUnique({
      where: { uid: partnerUid ?? uid },
      select: { name: true, payments: true },
    });
  }

  if (section === 'fixed' && tail) {
    const [partner, invoice] = await Promise.all([
      p.partner.findUnique({ where: { uid: partnerUid ?? uid }, select: { id: true, name: true } }),
      p.invoice.findUnique({ where: { uid: tail }, select: { id: true, no: true, kind: true, date: true } }),
    ]);
    if (!partner || !invoice) return null;
    const row = await p.partnerVehicle.findUnique({
      where: { partnerId_invoiceId: { partnerId: partner.id, invoiceId: invoice.id } },
      select: { rate: true, note: true },
    });
    return { partnerName: partner.name, invoiceNo: invoice.no, rate: row?.rate ?? null, note: row?.note ?? null };
  }

  // settlement/:partner/items/:itemUid/... — كمية صنف أو مبلغه، ومنها تعديل الأرشيف
  if (section === 'items' && tail) {
    const row = await p.partnerItem.findUnique({
      where: { uid: tail },
      include: {
        partner: { select: { name: true } }, product: { select: { name: true } }, posting: { select: { no: true } },
        invoice: { select: { no: true } }, deal: { select: { no: true } },
      },
    });
    if (!row) return null;
    return {
      settlementItem: row.product.name, partnerName: row.partner.name, docNo: row.invoice?.no ?? row.deal?.no ?? null,
      postingNo: row.posting?.no ?? null, qty: row.postedQty ?? row.qty, rate: row.rate, percent: row.percent, amount: row.postedAmount,
    };
  }

  // settlement/:partner/shipping/:manifestUid/amount — مبلغ العربية، ومنه تعديل الأرشيف
  if (section === 'shipping' && tail) {
    const row = await p.partnerManifest.findFirst({
      where: { partner: { uid: partnerUid ?? uid }, manifest: { uid: tail } },
      include: { partner: { select: { name: true } }, manifest: { select: { no: true } }, posting: { select: { no: true } } },
    });
    if (!row) return null;
    return {
      settlementItem: `شحن كشف #${row.manifest.no}`, partnerName: row.partner.name, docNo: null,
      postingNo: row.posting?.no ?? null, amount: row.postedAmount ?? row.amount,
    };
  }

  // settlement/:partner/price-lists/:uid — uid القائمة يأتي من الريسبونس
  return p.supplierPriceList.findUnique({
    where: { uid },
    include: { items: { include: { product: { select: { name: true } } } }, supplier: { select: { name: true } } },
  });
}

// Fields to snapshot BEFORE an update, keyed by entity string from URL
const BEFORE_FETCH: Record<
  string,
  (p: PrismaService, uid: string, parts: string[]) => Promise<Record<string, any> | null>
> = {
  invoices: (p, uid) => p.invoice.findUnique({
    where: { uid },
    select: {
      date: true, paid: true, note: true, pending: true,
      party: { select: { name: true } },
      warehouse: { select: { name: true } },
      items: { select: { productId: true, qty: true, price: true, product: { select: { uid: true, name: true } } } },
    },
  }),
  parties:       (p, uid) => p.party.findUnique({ where: { uid }, select: { name: true, phone: true } }),
  manifests:     (p, uid) => p.manifest.findUnique({ where: { uid }, select: { clientName: true, driverName: true, vehicleNo: true, trailerNo: true, note: true } }),
  deals: (p, uid) => p.deal.findUnique({
    where: { uid },
    select: {
      date: true, note: true,
      client: { select: { name: true } },
      supplier: { select: { name: true } },
      items: { select: { productId: true, qty: true, price: true, product: { select: { uid: true, name: true } } } },
    },
  }),
  products:      (p, uid) => p.product.findUnique({ where: { uid }, select: { name: true, unit: true } }),
  'driver-trips':(p, uid) => p.driverTrip.findUnique({ where: { uid }, select: { driverName: true, agreedFreight: true, note: true } }),
  requests:      (p, uid) => p.request.findUnique({ where: { uid }, select: { done: true, note: true } }),
  treasury:      (p, uid) => p.treasuryAccount.findUnique({ where: { uid }, select: { name: true, opening: true, currency: true } }),
  warehouses:    (p, uid) => p.warehouse.findUnique({ where: { uid }, select: { name: true } }),
  'expense-categories': (p, uid) => p.expenseCategory.findUnique({ where: { uid }, select: { name: true } }),
  drivers:       (p, uid) => p.driver.findUnique({ where: { uid }, select: { name: true, phone: true, phone2: true, vehicleNo: true, trailerNo: true, note: true } }),
  // Never select pinHash — audit snapshots must not carry credential material.
  users:         (p, uid) => p.user.findUnique({ where: { uid }, select: { name: true, admin: true, views: true, role: true } }),
  loans:         (p, uid) => p.loan.findUnique({ where: { uid }, select: { status: true, returnedQty: true, cashReturnedQty: true, note: true } }),
  orders:        (p, uid) => p.order.findUnique({ where: { uid }, select: { name: true, phone: true, note: true, status: true } }),
  // تعديل المبلغ للوحدة أو قائمة الأسعار أو إعدادات الاسم — كلها تحت settlement
  settlement:    (p, uid, parts) => settlementSnapshot(p, uid, parts),
};

// Full entity snapshot (with relation names) — captured BEFORE a DELETE (for
// undo/restore) and AFTER a CREATE (so the activity-log detail shows every field
// of the new record: quantity, product, date, party, … not just a short summary).
const DELETE_FETCH: Record<
  string,
  (p: PrismaService, uid: string, parts: string[]) => Promise<any>
> = {
  // Deleting one transaction can cascade to its whole group (see
  // transaction-cascade.ts) — snapshot every sibling sharing the groupId, not
  // just the one at the URL, so undo restores the whole group.
  transactions:         async (p, uid) => {
    const include = { party: true, treasury: true, treasury2: true, category: true } as const;
    const txn = await p.transaction.findUnique({ where: { uid }, include });
    if (!txn) return null;
    return txn.groupId ? p.transaction.findMany({ where: { groupId: txn.groupId }, include }) : [txn];
  },
  invoices:             (p, uid) => p.invoice.findUnique({ where: { uid }, include: { items: { include: { product: { select: { name: true } } } }, transactions: true, party: { select: { name: true } }, warehouse: { select: { name: true } }, treasury: { select: { name: true } } } }),
  deals:                (p, uid) => p.deal.findUnique({ where: { uid }, include: { items: { include: { product: { select: { name: true } } } }, charges: true, transactions: true, client: { select: { name: true } }, supplier: { select: { name: true } }, treasury: { select: { name: true } } } }),
  manifests:            (p, uid) => p.manifest.findUnique({ where: { uid }, include: { items: true } }),
  'driver-trips':       (p, uid) => p.driverTrip.findUnique({ where: { uid }, include: { payments: true } }),
  parties:              (p, uid) => p.party.findUnique({ where: { uid }, include: { transactions: true, requests: { include: { items: true } } } }),
  products:             (p, uid) => p.product.findUnique({ where: { uid } }),
  'expense-categories': (p, uid) => p.expenseCategory.findUnique({ where: { uid } }),
  adjustments:          (p, uid) => p.adjustment.findUnique({ where: { uid }, include: { product: { select: { name: true, unit: true } }, warehouse: { select: { name: true } } } }),
  drivers:              (p, uid) => p.driver.findUnique({ where: { uid } }),
  warehouses:           (p, uid) => p.warehouse.findUnique({ where: { uid } }),
  loans:                (p, uid) => p.loan.findUnique({ where: { uid }, include: { returns: true, product: { select: { name: true } }, warehouse: { select: { name: true } }, party: { select: { name: true } } } }),
  orders:               (p, uid) => p.order.findUnique({ where: { uid }, include: { items: true } }),
  requests:             (p, uid) => p.request.findUnique({ where: { uid }, include: { items: true } }),
  // التصفية: الاسم وإعداداته، حركات رأس المال، المبلغ للوحدة، وقوائم أسعار
  // المورد — كلها تحت نفس المسار، والقسم يُحدَّد من مقطع المسار. المسار متداخل
  // (settlement/:partner/<قسم>/:id) فـ uid المسار يطلع uid الاسم.
  settlement:           (p, uid, parts) => settlementSnapshot(p, uid, parts),
  'dollar-agents':      (p, uid) => p.dollarAgent.findUnique({ where: { uid }, include: { txs: true } }),
  treasury: (p, uid) => p.treasuryAccount.findUnique({
    where: { uid },
    include: {
      transactions:    { select: { uid: true } },
      transactionsAlt: { select: { uid: true } },
      invoices:        { select: { uid: true } },
      deals:           { select: { uid: true } },
    },
  }),
};

// Normalise a value so dates compare as YYYY-MM-DD strings
function norm(v: any): any {
  if (v == null) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  return v;
}

function computeDiff(
  before: Record<string, any>,
  after: Record<string, any>,
): Record<string, { from: any; to: any }> | undefined {
  const changes: Record<string, { from: any; to: any }> = {};
  for (const key of Object.keys(before)) {
    const from = norm(before[key]);
    const to   = norm(after[key]);
    if (after[key] !== undefined && to !== from) {
      changes[key] = { from, to };
    }
  }
  return Object.keys(changes).length ? changes : undefined;
}

/**
 * التعديل المطلوب على فاتورة (body الطلب، بالـ uid) بنفس شكل رد الفاتورة اللي
 * computeInvoiceLikeDiff بيقارن بيه: أسماء الطرف والمخزن والأصناف بدل المعرّفات.
 */
async function requestedInvoice(p: PrismaService, dto: any) {
  if (!dto || !Array.isArray(dto.items)) return null;
  const productUids = [...new Set<string>(dto.items.map((i: any) => i.productId).filter(Boolean))];
  const [party, warehouse, products] = await Promise.all([
    dto.partyId ? p.party.findUnique({ where: { uid: dto.partyId }, select: { name: true } }) : null,
    dto.warehouseId ? p.warehouse.findUnique({ where: { uid: dto.warehouseId }, select: { name: true } }) : null,
    p.product.findMany({ where: { uid: { in: productUids } }, select: { uid: true, name: true } }),
  ]);
  const nameOf = new Map(products.map((x) => [x.uid, x.name]));
  return {
    date: dto.date ? new Date(dto.date).toISOString() : undefined,
    paid: dto.paid ?? 0,
    note: dto.note ?? null,
    pending: dto.pending,
    party: party ? { name: party.name } : null,
    warehouse: warehouse ? { name: warehouse.name } : null,
    items: dto.items.map((i: any) => ({
      qty: i.qty, price: i.price, product: { id: i.productId, name: nameOf.get(i.productId) ?? 'صنف' },
    })),
  };
}

// Invoice/deal line items are fully replaced on every update (deleteMany + create),
// so item rows get a new uid each time — match before/after by product instead.
function computeItemsDiff(
  beforeItems: any[] = [],
  afterItems: any[] = [],
): Record<string, { from: any; to: any }> {
  const changes: Record<string, { from: any; to: any }> = {};
  // نفس الصنف قبل وبعد لازم يطلع بنفس المفتاح: اللقطة القديمة من الداتابيز فيها
  // product.uid، والرد بعد UidSerializer فيه product.id = الـ uid (والـ productId
  // الرقمي مش موجود). المقارنة بالرقم الداخلي كانت بتطلّع كل صنف «محذوف ومضاف».
  const keyOf = (it: any) => {
    const uid = it.product?.uid ?? (typeof it.product?.id === 'string' ? it.product.id : undefined)
      ?? (typeof it.productId === 'string' ? it.productId : undefined);
    return uid ? `p${uid}` : (it.product?.name ?? 'صنف');
  };
  const nameOf = (it: any) => it.product?.name ?? 'صنف';

  // نفس الصنف ممكن يتكرر في أكتر من سطر — كل سطوره بتتجمع تحت مفتاح واحد،
  // وإلا Map كان بيحتفظ بآخر سطر بس ويقارنه.
  const group = (items: any[]) => {
    const m = new Map<string, any[]>();
    for (const it of items) m.set(keyOf(it), [...(m.get(keyOf(it)) ?? []), it]);
    return m;
  };
  const lineTxt = (it: any) => `${it.qty} × ${it.price}`;
  const linesTxt = (its: any[]) => its.map(lineTxt).join(' + ');
  const sortedTxt = (its: any[]) => its.map(lineTxt).sort().join(' + ');

  const beforeMap = group(beforeItems);
  const afterMap  = group(afterItems);

  for (const [key, bs] of beforeMap) {
    const name = nameOf(bs[0]);
    const as = afterMap.get(key);
    if (!as) {
      changes[`صنف محذوف — ${name}`] = { from: linesTxt(bs), to: null };
      continue;
    }
    if (bs.length === 1 && as.length === 1) {
      const [b] = bs; const [a] = as;
      if (a.price !== b.price) changes[`السعر — ${name}`] = { from: b.price, to: a.price };
      if (a.qty !== b.qty) changes[`الكمية — ${name}`] = { from: b.qty, to: a.qty };
    } else if (sortedTxt(bs) !== sortedTxt(as)) {
      // صنف في أكتر من سطر: السطور كلها قبل وبعد
      changes[`سطور الصنف — ${name}`] = { from: sortedTxt(bs), to: sortedTxt(as) };
    }
  }
  for (const [key, as] of afterMap) {
    if (!beforeMap.has(key)) {
      changes[`صنف مضاف — ${nameOf(as[0])}`] = { from: null, to: linesTxt(as) };
    }
  }
  return changes;
}

// Invoices/deals need item-level diffing on top of the generic scalar diff —
// handled separately from computeDiff() rather than folded into it.
function computeInvoiceLikeDiff(
  entity: 'invoices' | 'deals',
  before: Record<string, any>,
  after: Record<string, any>,
): Record<string, { from: any; to: any }> | undefined {
  const scalarKeys = entity === 'invoices' ? ['date', 'paid', 'note'] : ['date', 'note'];
  const scalarBefore: Record<string, any> = {};
  const scalarAfter: Record<string, any> = {};
  for (const k of scalarKeys) { scalarBefore[k] = before[k]; scalarAfter[k] = after[k]; }

  const changes: Record<string, { from: any; to: any }> = { ...(computeDiff(scalarBefore, scalarAfter) ?? {}) };

  if (entity === 'invoices') {
    const fromName = before.party?.name ?? null;
    const toName   = after.party?.name ?? null;
    if (fromName !== toName) changes['العميل/المورد'] = { from: fromName, to: toName };
    const fromWh = before.warehouse?.name ?? null;
    const toWh   = after.warehouse?.name ?? null;
    if (fromWh !== toWh) changes['المخزن'] = { from: fromWh, to: toWh };
    // ترحيل فاتورة معلقة
    if (before.pending === true && after.pending === false) changes['الحالة'] = { from: 'معلقة', to: 'مرحّلة' };
  } else {
    const fromClient = before.client?.name ?? null;
    const toClient   = after.client?.name ?? null;
    if (fromClient !== toClient) changes['العميل'] = { from: fromClient, to: toClient };
    const fromSupplier = before.supplier?.name ?? null;
    const toSupplier   = after.supplier?.name ?? null;
    if (fromSupplier !== toSupplier) changes['المورد'] = { from: fromSupplier, to: toSupplier };
  }

  Object.assign(changes, computeItemsDiff(before.items, after.items));

  return Object.keys(changes).length ? changes : undefined;
}

// Build a human sentence describing the record — what it is, its quantity, and for
// whom — from the full snapshot (available for create/update/delete alike). Shown as
// the activity-log row's "التفاصيل" so you can read what happened without opening it.
// المبلغ بشكل مقروء مع عملة الفاتورة.
function fmtAmount(v: any, currency?: string): string {
  return `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency === 'USD' ? '$' : 'ج.م'}`;
}

// إجمالي الأصناف والمدفوع — بيتحسبوا من الـ snapshot مش محفوظين على الفاتورة.
function moneyTxt(s: any): string {
  const items = Array.isArray(s.items) ? s.items : [];
  const total = items.reduce((t: number, it: any) => t + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const paid = Number(s.paid) || 0;
  const parts: string[] = [];
  if (total) parts.push(`إجمالي ${fmtAmount(total, s.currency)}`);
  if (paid) parts.push(`مدفوع ${fmtAmount(paid, s.currency)}`);
  return parts.length ? ' — ' + parts.join(' · ') : '';
}

// الخزنة اللي المبلغ خرج/دخل منها، والمخزن اللي البضاعة اتحركت فيه.
function placeTxt(s: any): string {
  const parts: string[] = [];
  if (s.treasury?.name) parts.push(`خزنة ${s.treasury.name}`);
  if (s.warehouse?.name) parts.push(`مخزن ${s.warehouse.name}`);
  return parts.length ? ' — ' + parts.join(' · ') : '';
}

function buildSummary(entity: string, snap: any): string | null {
  if (!snap || Array.isArray(snap)) return null; // transactions handled separately
  const s = snap;
  const n = (v: any) => (v == null ? '' : String(v));
  const items = Array.isArray(s.items) ? s.items.length : 0;
  const itemsTxt = items ? ` — ${items} صنف` : '';
  switch (entity) {
    case 'adjustments':
      return `${s.product?.name ?? 'صنف'} ${s.qty > 0 ? '+' : ''}${n(s.qty)}${s.warehouse?.name ? ' — ' + s.warehouse.name : ''}`;
    case 'invoices': {
      const who = s.party?.name ? ` — ${s.kind === 'SALE' ? 'العميل' : 'المورد'}: ${s.party.name}` : '';
      return `فاتورة ${s.kind === 'SALE' ? 'بيع' : 'شراء'}${s.pending ? ' معلقة' : ''} #${n(s.no)}${who}${itemsTxt}${moneyTxt(s)}${placeTxt(s)}`;
    }
    case 'deals': {
      const who = [s.client?.name ? `عميل ${s.client.name}` : '', s.supplier?.name ? `مورد ${s.supplier.name}` : ''].filter(Boolean).join(' / ');
      return `بيع خارجي #${n(s.no)}${who ? ' — ' + who : ''}${itemsTxt}${moneyTxt(s)}${placeTxt(s)}`;
    }
    case 'loans':
      return `عارية: ${s.product?.name ?? 'صنف'} ${n(s.qty)}${s.borrowerName || s.party?.name ? ' — ' + (s.borrowerName || s.party?.name) : ''}`;
    case 'manifests':
      return `كشف عربية #${n(s.no)}${s.clientName ? ' — ' + s.clientName : ''}${s.driverName ? ' — سائق ' + s.driverName : ''}`;
    case 'orders':
      return `طلبية — ${n(s.name)}${itemsTxt}`;
    case 'requests':
      return `طلب عميل${itemsTxt}`;
    case 'parties':
      return `${s.role === 'CLIENT' ? 'عميل' : s.role === 'SUPPLIER' ? 'مورد' : 'طرف'}: ${n(s.name)}`;
    case 'products':
      return `صنف: ${n(s.name)}`;
    case 'treasury':
      return `خزنة: ${n(s.name)}`;
    case 'warehouses':
      return `مخزن: ${n(s.name)}`;
    case 'expense-categories':
      return `بند مصروف: ${n(s.name)}`;
    case 'drivers':
      return `سائق: ${n(s.name)}`;
    case 'dollar-agents':
      return `وكيل دولار: ${n(s.name)}`;
    case 'driver-trips':
      return `رحلة سائق: ${n(s.driverName)}${s.agreedFreight ? ' — ناولون ' + n(s.agreedFreight) : ''}`;
    case 'settlement': {
      // اللقطة تختلف بحسب القسم: اسم، حركة رأس مال، مبلغ للوحدة، أو قائمة أسعار
      if (s.settlementItem) {
        const price = s.rate != null ? ` × ${fmtAmount(s.rate)}` : s.percent != null ? ` × ${s.percent}%` : '';
        return `تصفية ${n(s.partnerName)}: ${s.settlementItem}${s.docNo ? ` (#${s.docNo})` : ''}${s.qty != null ? ` — ${s.qty}${price}` : ''}${s.amount != null ? ` = ${fmtAmount(s.amount)}` : ''}${s.postingNo ? ` — ترحيل #${s.postingNo}` : ''}`;
      }
      if (s.shareBasis) {
        const how = s.shareBasis === 'FIXED' ? 'تصفية ثابتة'
          : `رأس مال ${fmtAmount(s.capital)}`;
        return `تصفية: ${n(s.name)} — ${how}${s.shippingEnabled ? ' + شحن' : ''}`;
      }
      // الدفعة والحركة كلتاهما {amount, partner} — الدفعة دائماً موجبة وبلا
      // إشارة، فنميّزها بوجود الحركة في اللقطة لا بالمبلغ
      if (s.amount !== undefined && s.partner?.name) {
        return s.isPayment
          ? `دفعة لـ ${n(s.partner.name)}: ${fmtAmount(s.amount)}`
          : `رأس مال ${n(s.partner.name)}: ${s.amount > 0 ? 'إضافة' : 'نقص'} ${fmtAmount(Math.abs(s.amount))}`;
      }
      if (Array.isArray(s.payments)) {
        return `دفعات ${n(s.name)}: ${s.payments.length} دفعة بإجمالي ${fmtAmount(s.payments.reduce((t: number, x: any) => t + (Number(x.amount) || 0), 0))}`;
      }
      if (s.invoiceNo !== undefined) {
        return `تصفية ${n(s.partnerName)}: فاتورة شراء #${n(s.invoiceNo)} — المبلغ للوحدة ${fmtAmount(s.rate)}`;
      }
      if (Array.isArray(s.capitalMovements)) {
        return `رأس مال ${n(s.name)}: ${s.capitalMovements.length} حركة`;
      }
      if (Array.isArray(s.selectedInvoices)) {
        return `تصفية ${n(s.name)}: ${s.selectedInvoices.length} فاتورة محددة`;
      }
      if (s.supplier?.name) {
        return `قائمة أسعار ${n(s.supplier.name)}${items ? ` — ${items} صنف` : ''}`;
      }
      return null;
    }
    default:
      return null;
  }
}

// Human summary for a deleted transaction (or its whole group), built from the
// enriched DELETE_FETCH snapshot — falls back gracefully if a leg has no party/treasury.
function describeTxnDelete(snapshot: any): string | null {
  const rows: any[] = Array.isArray(snapshot) ? snapshot : [snapshot];
  const first = rows[0];
  if (!first) return null;
  const amt = first.debit || first.credit || first.cashIn || first.cashOut || first.cashIn2 || first.cashOut2 || 0;
  const who = first.party?.name ? ` — ${first.party.name}` : '';
  const where = first.treasury?.name ? ` (${first.treasury.name})` : '';
  return `${first.type} ${amt}${who}${where}`;
}

// وصف ما سيُحذف — لطلبات الحذف بانتظار موافقة المالك. parts = مقاطع المسار بعد /api.
export async function describeDeleteTarget(prisma: PrismaService, parts: string[]): Promise<string | null> {
  const entity = parts[0];
  const pathUid = parts[1] && UID_RE.test(parts[1]) ? parts[1] : ([...parts].reverse().find((s) => UID_RE.test(s)) ?? null);
  if (!entity || !pathUid || !DELETE_FETCH[entity]) return null;
  const snap = await DELETE_FETCH[entity](prisma, pathUid, ['api', ...parts]).catch(() => null);
  if (!snap) return null;
  const base = entity === 'transactions' ? describeTxnDelete(snap) : (buildSummary(entity, snap) ?? snap.no ?? snap.name ?? null);
  return base != null ? String(base) + backdateNote((Array.isArray(snap) ? snap[0] : snap)?.date) : null;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  async intercept(ctx: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const req    = ctx.switchToHttp().getRequest();
    const action = ACTION[req.method];

    if (!action || !req.user) return next.handle();

    const parts  = String(req.originalUrl || req.url || '').split('?')[0].split('/').filter(Boolean);
    const entity = parts[0] === 'api' ? parts[1] : parts[0];

    if (!entity || SKIP.has(entity)) return next.handle();

    // Money-movement CREATE/UPDATE gets a hand-built, entity-aware summary written
    // directly by TransactionsService (compound multi-leg actions, party/treasury
    // names) — only DELETE still goes through this generic path (see below).
    if (entity === 'transactions' && action !== 'DELETE') return next.handle();

    // Extract the entity uid from the URL path (works for PATCH / DELETE / resolve sub-routes)
    const uidIdx = parts[0] === 'api' ? 2 : 1;
    // الموضع المعتاد، وإلا آخر مقطع يشبه uid — مسارات مثل
    // settlement/partners/:uid كان uid فيها يسقط فلا تُؤخذ لقطة قبل الحذف
    const pathUid = parts[uidIdx] && UID_RE.test(parts[uidIdx])
      ? parts[uidIdx]
      : ([...parts].reverse().find((s) => UID_RE.test(s)) ?? null);

    // For UPDATE, snapshot the entity before the handler mutates it
    let before: Record<string, any> | null = null;
    if (action === 'UPDATE') {
      const uid = pathUid;
      if (uid && BEFORE_FETCH[entity]) {
        before = await BEFORE_FETCH[entity](this.prisma, uid, parts).catch(() => null);
      }
    }

    // For DELETE, capture the full entity snapshot before it's gone
    let snapshot: any = null;
    if (action === 'DELETE' && pathUid && DELETE_FETCH[entity]) {
      snapshot = await DELETE_FETCH[entity](this.prisma, pathUid, parts).catch(() => null);
    }

    return next.handle().pipe(
      tap((body) => {
        if (!req.user) return;
        // حذف من غير المالك اتحفظ طلب بس — ما اتحذفش حاجة، فمفيش سجل حذف لسه.
        if (body?.deleteRequested) return;

        // Fire-and-forget async write: CREATE/UPDATE re-fetch the record after the
        // handler ran, so the activity-log detail shows the full current state of the
        // record — every field, with relation names — for adds, edits, and deletes alike.
        void (async () => {
          const isDeleteTxn = entity === 'transactions' && action === 'DELETE';
          // The global UidSerializer runs before this tap and renames the response's
          // `uid` → `id` (a cuid string), so read whichever is present. Without this the
          // created record's uid was lost, so CREATE entries got no snapshot at all.
          const bodyUid = body?.uid ?? (typeof body?.id === 'string' ? body.id : undefined);
          const entityUid = bodyUid ?? pathUid ?? null;

          // Full snapshot of the record: pre-fetched for DELETE, re-fetched here for
          // CREATE/UPDATE (on UPDATE it complements the field-level diff with the
          // complete post-change record).
          let fullSnapshot = snapshot;
          if ((action === 'CREATE' || action === 'UPDATE') && entityUid && DELETE_FETCH[entity]) {
            fullSnapshot = await DELETE_FETCH[entity](this.prisma, entityUid, parts).catch(() => null);
          }

          const baseSummary = isDeleteTxn
            ? describeTxnDelete(snapshot)
            : (buildSummary(entity, fullSnapshot) ?? body?.no ?? body?.name ?? body?.summary ?? body?.clientName ?? body?.driverName ?? null);
          // تاريخ المستند (فاتورة، حركة، تسوية…) لو مختلف عن يوم التسجيل.
          const docDate = (Array.isArray(fullSnapshot) ? fullSnapshot[0] : fullSnapshot)?.date;
          const summary = baseSummary != null ? String(baseSummary) + backdateNote(docDate) : null;
          // تعديل فاتورة من غير المالك بيرجع { pending: true } بس (الفاتورة ما اتغيّرتش لحد
          // الموافقة) — فالمقارنة بتبقى مع التعديل المطلوب نفسه، مش مع الرد.
          const isEditRequest = entity === 'invoices' && action === 'UPDATE' && body?.pending === true && body?.id == null;
          const after = isEditRequest ? await requestedInvoice(this.prisma, req.body).catch(() => null) : body;
          const diff = action === 'UPDATE' && before && after
            ? (entity === 'invoices' || entity === 'deals')
              ? computeInvoiceLikeDiff(entity, before, after)
              : computeDiff(before, after)
            : undefined;

          await this.prisma.auditLog
            .create({
              data: {
                userName: req.user.name,
                action,
                entity,
                entityUid: entityUid ? String(entityUid) : null,
                summary: summary ? String(summary) : null,
                ...(diff ? { diff } : {}),
                ...(fullSnapshot ? { snapshot: fullSnapshot } : {}),
                ...(action === 'UPDATE' && !req.user.admin ? { reviewStatus: 'PENDING' } : {}),
              },
            })
            .catch(() => undefined);
        })();
      }),
    );
  }
}
