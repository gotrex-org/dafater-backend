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
exports.AuditInterceptor = void 0;
exports.describeDeleteTarget = describeDeleteTarget;
const common_1 = require("@nestjs/common");
const operators_1 = require("rxjs/operators");
const prisma_service_1 = require("../../prisma/prisma.service");
const local_day_1 = require("../../common/local-day");
const ACTION = { POST: 'CREATE', PATCH: 'UPDATE', PUT: 'UPDATE', DELETE: 'DELETE' };
const SKIP = new Set(['auth', 'audit', 'push', 'notifications', 'treasury-closings', 'whatsapp', 'wa-groups', 'mcp', 'claude-entries']);
const UID_RE = /^c[a-z0-9]{20,}$/;
function settlementSegments(parts) {
    const segs = parts[0] === 'api' ? parts.slice(1) : parts;
    return { section: segs[2] ?? null, tail: segs[3] ?? null, partnerUid: segs[1] ?? null };
}
async function settlementSnapshot(p, uid, parts) {
    const { section, tail, partnerUid } = settlementSegments(parts);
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
        if (!row)
            return null;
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
    if (section === 'vehicles' || section === 'vehicles-all') {
        const row = await p.partner.findUnique({
            where: { uid: partnerUid ?? uid },
            include: { vehicles: { include: { invoice: { select: { no: true, kind: true, date: true } } } } },
        });
        if (!row)
            return null;
        return {
            name: row.name,
            selectedInvoices: row.vehicles.map((v) => ({
                invoiceNo: v.invoice.no, kind: v.invoice.kind, rate: v.rate,
            })),
        };
    }
    if (section === 'trucks') {
        const row = await p.partner.findUnique({
            where: { uid: partnerUid ?? uid },
            include: { trucks: { include: { invoice: { select: { no: true, date: true } } } } },
        });
        if (!row)
            return null;
        return {
            name: row.name,
            selectedTrucks: row.trucks.map((t) => ({ invoiceNo: t.invoice.no, date: t.invoice.date })),
        };
    }
    if (section === 'capital') {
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
        if (!partner || !invoice)
            return null;
        const row = await p.partnerVehicle.findUnique({
            where: { partnerId_invoiceId: { partnerId: partner.id, invoiceId: invoice.id } },
            select: { rate: true, note: true },
        });
        return { partnerName: partner.name, invoiceNo: invoice.no, rate: row?.rate ?? null, note: row?.note ?? null };
    }
    if (section === 'items' && tail) {
        const row = await p.partnerItem.findUnique({
            where: { uid: tail },
            include: {
                partner: { select: { name: true } }, product: { select: { name: true } }, posting: { select: { no: true } },
                invoice: { select: { no: true } }, deal: { select: { no: true } },
            },
        });
        if (!row)
            return null;
        return {
            settlementItem: row.product.name, partnerName: row.partner.name, docNo: row.invoice?.no ?? row.deal?.no ?? null,
            postingNo: row.posting?.no ?? null, qty: row.postedQty ?? row.qty, rate: row.rate, percent: row.percent, amount: row.postedAmount,
        };
    }
    if (section === 'shipping' && tail) {
        const row = await p.partnerManifest.findFirst({
            where: { partner: { uid: partnerUid ?? uid }, manifest: { uid: tail } },
            include: { partner: { select: { name: true } }, manifest: { select: { no: true } }, posting: { select: { no: true } } },
        });
        if (!row)
            return null;
        return {
            settlementItem: `شحن كشف #${row.manifest.no}`, partnerName: row.partner.name, docNo: null,
            postingNo: row.posting?.no ?? null, amount: row.postedAmount ?? row.amount,
        };
    }
    return p.supplierPriceList.findUnique({
        where: { uid },
        include: { items: { include: { product: { select: { name: true } } } }, supplier: { select: { name: true } } },
    });
}
const BEFORE_FETCH = {
    invoices: (p, uid) => p.invoice.findUnique({
        where: { uid },
        select: {
            date: true, paid: true, note: true, pending: true,
            party: { select: { name: true } },
            warehouse: { select: { name: true } },
            items: { select: { productId: true, qty: true, price: true, product: { select: { uid: true, name: true } } } },
        },
    }),
    parties: (p, uid) => p.party.findUnique({ where: { uid }, select: { name: true, phone: true } }),
    manifests: (p, uid) => p.manifest.findUnique({ where: { uid }, select: { clientName: true, driverName: true, vehicleNo: true, trailerNo: true, note: true } }),
    deals: (p, uid) => p.deal.findUnique({
        where: { uid },
        select: {
            date: true, note: true,
            client: { select: { name: true } },
            supplier: { select: { name: true } },
            items: { select: { productId: true, qty: true, price: true, product: { select: { uid: true, name: true } } } },
        },
    }),
    products: (p, uid) => p.product.findUnique({ where: { uid }, select: { name: true, unit: true } }),
    'driver-trips': (p, uid) => p.driverTrip.findUnique({ where: { uid }, select: { driverName: true, agreedFreight: true, note: true } }),
    requests: (p, uid) => p.request.findUnique({ where: { uid }, select: { done: true, note: true } }),
    treasury: (p, uid) => p.treasuryAccount.findUnique({ where: { uid }, select: { name: true, opening: true, currency: true } }),
    warehouses: (p, uid) => p.warehouse.findUnique({ where: { uid }, select: { name: true } }),
    'expense-categories': (p, uid) => p.expenseCategory.findUnique({ where: { uid }, select: { name: true } }),
    drivers: (p, uid) => p.driver.findUnique({ where: { uid }, select: { name: true, phone: true, phone2: true, vehicleNo: true, trailerNo: true, note: true } }),
    users: (p, uid) => p.user.findUnique({ where: { uid }, select: { name: true, admin: true, views: true, role: true } }),
    loans: (p, uid) => p.loan.findUnique({ where: { uid }, select: { status: true, returnedQty: true, cashReturnedQty: true, note: true } }),
    orders: (p, uid) => p.order.findUnique({ where: { uid }, select: { name: true, phone: true, note: true, status: true } }),
    settlement: (p, uid, parts) => settlementSnapshot(p, uid, parts),
};
const DELETE_FETCH = {
    transactions: async (p, uid) => {
        const include = { party: true, treasury: true, treasury2: true, category: true };
        const txn = await p.transaction.findUnique({ where: { uid }, include });
        if (!txn)
            return null;
        return txn.groupId ? p.transaction.findMany({ where: { groupId: txn.groupId }, include }) : [txn];
    },
    invoices: (p, uid) => p.invoice.findUnique({ where: { uid }, include: { items: { include: { product: { select: { name: true } } } }, transactions: true, party: { select: { name: true } }, warehouse: { select: { name: true } }, treasury: { select: { name: true } } } }),
    deals: (p, uid) => p.deal.findUnique({ where: { uid }, include: { items: { include: { product: { select: { name: true } } } }, charges: true, transactions: true, client: { select: { name: true } }, supplier: { select: { name: true } }, treasury: { select: { name: true } } } }),
    manifests: (p, uid) => p.manifest.findUnique({ where: { uid }, include: { items: true } }),
    'driver-trips': (p, uid) => p.driverTrip.findUnique({ where: { uid }, include: { payments: true } }),
    parties: (p, uid) => p.party.findUnique({ where: { uid }, include: { transactions: true, requests: { include: { items: true } } } }),
    products: (p, uid) => p.product.findUnique({ where: { uid } }),
    'expense-categories': (p, uid) => p.expenseCategory.findUnique({ where: { uid } }),
    adjustments: (p, uid) => p.adjustment.findUnique({ where: { uid }, include: { product: { select: { name: true, unit: true } }, warehouse: { select: { name: true } } } }),
    drivers: (p, uid) => p.driver.findUnique({ where: { uid } }),
    warehouses: (p, uid) => p.warehouse.findUnique({ where: { uid } }),
    loans: (p, uid) => p.loan.findUnique({ where: { uid }, include: { returns: true, product: { select: { name: true } }, warehouse: { select: { name: true } }, party: { select: { name: true } } } }),
    orders: (p, uid) => p.order.findUnique({ where: { uid }, include: { items: true } }),
    requests: (p, uid) => p.request.findUnique({ where: { uid }, include: { items: true } }),
    settlement: (p, uid, parts) => settlementSnapshot(p, uid, parts),
    'dollar-agents': (p, uid) => p.dollarAgent.findUnique({ where: { uid }, include: { txs: true } }),
    treasury: (p, uid) => p.treasuryAccount.findUnique({
        where: { uid },
        include: {
            transactions: { select: { uid: true } },
            transactionsAlt: { select: { uid: true } },
            invoices: { select: { uid: true } },
            deals: { select: { uid: true } },
        },
    }),
};
function norm(v) {
    if (v == null)
        return null;
    if (v instanceof Date)
        return v.toISOString().slice(0, 10);
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v))
        return v.slice(0, 10);
    return v;
}
function computeDiff(before, after) {
    const changes = {};
    for (const key of Object.keys(before)) {
        const from = norm(before[key]);
        const to = norm(after[key]);
        if (after[key] !== undefined && to !== from) {
            changes[key] = { from, to };
        }
    }
    return Object.keys(changes).length ? changes : undefined;
}
async function requestedInvoice(p, dto) {
    if (!dto || !Array.isArray(dto.items))
        return null;
    const productUids = [...new Set(dto.items.map((i) => i.productId).filter(Boolean))];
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
        items: dto.items.map((i) => ({
            qty: i.qty, price: i.price, product: { id: i.productId, name: nameOf.get(i.productId) ?? 'صنف' },
        })),
    };
}
function computeItemsDiff(beforeItems = [], afterItems = []) {
    const changes = {};
    const keyOf = (it) => {
        const uid = it.product?.uid ?? (typeof it.product?.id === 'string' ? it.product.id : undefined)
            ?? (typeof it.productId === 'string' ? it.productId : undefined);
        return uid ? `p${uid}` : (it.product?.name ?? 'صنف');
    };
    const nameOf = (it) => it.product?.name ?? 'صنف';
    const group = (items) => {
        const m = new Map();
        for (const it of items)
            m.set(keyOf(it), [...(m.get(keyOf(it)) ?? []), it]);
        return m;
    };
    const lineTxt = (it) => `${it.qty} × ${it.price}`;
    const linesTxt = (its) => its.map(lineTxt).join(' + ');
    const sortedTxt = (its) => its.map(lineTxt).sort().join(' + ');
    const beforeMap = group(beforeItems);
    const afterMap = group(afterItems);
    for (const [key, bs] of beforeMap) {
        const name = nameOf(bs[0]);
        const as = afterMap.get(key);
        if (!as) {
            changes[`صنف محذوف — ${name}`] = { from: linesTxt(bs), to: null };
            continue;
        }
        if (bs.length === 1 && as.length === 1) {
            const [b] = bs;
            const [a] = as;
            if (a.price !== b.price)
                changes[`السعر — ${name}`] = { from: b.price, to: a.price };
            if (a.qty !== b.qty)
                changes[`الكمية — ${name}`] = { from: b.qty, to: a.qty };
        }
        else if (sortedTxt(bs) !== sortedTxt(as)) {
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
function computeInvoiceLikeDiff(entity, before, after) {
    const scalarKeys = entity === 'invoices' ? ['date', 'paid', 'note'] : ['date', 'note'];
    const scalarBefore = {};
    const scalarAfter = {};
    for (const k of scalarKeys) {
        scalarBefore[k] = before[k];
        scalarAfter[k] = after[k];
    }
    const changes = { ...(computeDiff(scalarBefore, scalarAfter) ?? {}) };
    if (entity === 'invoices') {
        const fromName = before.party?.name ?? null;
        const toName = after.party?.name ?? null;
        if (fromName !== toName)
            changes['العميل/المورد'] = { from: fromName, to: toName };
        const fromWh = before.warehouse?.name ?? null;
        const toWh = after.warehouse?.name ?? null;
        if (fromWh !== toWh)
            changes['المخزن'] = { from: fromWh, to: toWh };
        if (before.pending === true && after.pending === false)
            changes['الحالة'] = { from: 'معلقة', to: 'مرحّلة' };
    }
    else {
        const fromClient = before.client?.name ?? null;
        const toClient = after.client?.name ?? null;
        if (fromClient !== toClient)
            changes['العميل'] = { from: fromClient, to: toClient };
        const fromSupplier = before.supplier?.name ?? null;
        const toSupplier = after.supplier?.name ?? null;
        if (fromSupplier !== toSupplier)
            changes['المورد'] = { from: fromSupplier, to: toSupplier };
    }
    Object.assign(changes, computeItemsDiff(before.items, after.items));
    return Object.keys(changes).length ? changes : undefined;
}
function fmtAmount(v, currency) {
    return `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency === 'USD' ? '$' : 'ج.م'}`;
}
function moneyTxt(s) {
    const items = Array.isArray(s.items) ? s.items : [];
    const total = items.reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
    const paid = Number(s.paid) || 0;
    const parts = [];
    if (total)
        parts.push(`إجمالي ${fmtAmount(total, s.currency)}`);
    if (paid)
        parts.push(`مدفوع ${fmtAmount(paid, s.currency)}`);
    return parts.length ? ' — ' + parts.join(' · ') : '';
}
function placeTxt(s) {
    const parts = [];
    if (s.treasury?.name)
        parts.push(`خزنة ${s.treasury.name}`);
    if (s.warehouse?.name)
        parts.push(`مخزن ${s.warehouse.name}`);
    return parts.length ? ' — ' + parts.join(' · ') : '';
}
function buildSummary(entity, snap) {
    if (!snap || Array.isArray(snap))
        return null;
    const s = snap;
    const n = (v) => (v == null ? '' : String(v));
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
            if (s.settlementItem) {
                const price = s.rate != null ? ` × ${fmtAmount(s.rate)}` : s.percent != null ? ` × ${s.percent}%` : '';
                return `تصفية ${n(s.partnerName)}: ${s.settlementItem}${s.docNo ? ` (#${s.docNo})` : ''}${s.qty != null ? ` — ${s.qty}${price}` : ''}${s.amount != null ? ` = ${fmtAmount(s.amount)}` : ''}${s.postingNo ? ` — ترحيل #${s.postingNo}` : ''}`;
            }
            if (s.shareBasis) {
                const how = s.shareBasis === 'FIXED' ? 'تصفية ثابتة'
                    : `رأس مال ${fmtAmount(s.capital)}`;
                return `تصفية: ${n(s.name)} — ${how}${s.shippingEnabled ? ' + شحن' : ''}`;
            }
            if (s.amount !== undefined && s.partner?.name) {
                return s.isPayment
                    ? `دفعة لـ ${n(s.partner.name)}: ${fmtAmount(s.amount)}`
                    : `رأس مال ${n(s.partner.name)}: ${s.amount > 0 ? 'إضافة' : 'نقص'} ${fmtAmount(Math.abs(s.amount))}`;
            }
            if (Array.isArray(s.payments)) {
                return `دفعات ${n(s.name)}: ${s.payments.length} دفعة بإجمالي ${fmtAmount(s.payments.reduce((t, x) => t + (Number(x.amount) || 0), 0))}`;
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
function describeTxnDelete(snapshot) {
    const rows = Array.isArray(snapshot) ? snapshot : [snapshot];
    const first = rows[0];
    if (!first)
        return null;
    const amt = first.debit || first.credit || first.cashIn || first.cashOut || first.cashIn2 || first.cashOut2 || 0;
    const who = first.party?.name ? ` — ${first.party.name}` : '';
    const where = first.treasury?.name ? ` (${first.treasury.name})` : '';
    return `${first.type} ${amt}${who}${where}`;
}
async function describeDeleteTarget(prisma, parts) {
    const entity = parts[0];
    const pathUid = parts[1] && UID_RE.test(parts[1]) ? parts[1] : ([...parts].reverse().find((s) => UID_RE.test(s)) ?? null);
    if (!entity || !pathUid || !DELETE_FETCH[entity])
        return null;
    const snap = await DELETE_FETCH[entity](prisma, pathUid, ['api', ...parts]).catch(() => null);
    if (!snap)
        return null;
    const base = entity === 'transactions' ? describeTxnDelete(snap) : (buildSummary(entity, snap) ?? snap.no ?? snap.name ?? null);
    return base != null ? String(base) + (0, local_day_1.backdateNote)((Array.isArray(snap) ? snap[0] : snap)?.date) : null;
}
let AuditInterceptor = class AuditInterceptor {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async intercept(ctx, next) {
        const req = ctx.switchToHttp().getRequest();
        const action = ACTION[req.method];
        if (!action || !req.user)
            return next.handle();
        const parts = String(req.originalUrl || req.url || '').split('?')[0].split('/').filter(Boolean);
        const entity = parts[0] === 'api' ? parts[1] : parts[0];
        if (!entity || SKIP.has(entity))
            return next.handle();
        if (entity === 'transactions' && action !== 'DELETE')
            return next.handle();
        const uidIdx = parts[0] === 'api' ? 2 : 1;
        const pathUid = parts[uidIdx] && UID_RE.test(parts[uidIdx])
            ? parts[uidIdx]
            : ([...parts].reverse().find((s) => UID_RE.test(s)) ?? null);
        let before = null;
        if (action === 'UPDATE') {
            const uid = pathUid;
            if (uid && BEFORE_FETCH[entity]) {
                before = await BEFORE_FETCH[entity](this.prisma, uid, parts).catch(() => null);
            }
        }
        let snapshot = null;
        if (action === 'DELETE' && pathUid && DELETE_FETCH[entity]) {
            snapshot = await DELETE_FETCH[entity](this.prisma, pathUid, parts).catch(() => null);
        }
        return next.handle().pipe((0, operators_1.tap)((body) => {
            if (!req.user)
                return;
            if (body?.deleteRequested)
                return;
            void (async () => {
                const isDeleteTxn = entity === 'transactions' && action === 'DELETE';
                const bodyUid = body?.uid ?? (typeof body?.id === 'string' ? body.id : undefined);
                const entityUid = bodyUid ?? pathUid ?? null;
                let fullSnapshot = snapshot;
                if ((action === 'CREATE' || action === 'UPDATE') && entityUid && DELETE_FETCH[entity]) {
                    fullSnapshot = await DELETE_FETCH[entity](this.prisma, entityUid, parts).catch(() => null);
                }
                const baseSummary = isDeleteTxn
                    ? describeTxnDelete(snapshot)
                    : (buildSummary(entity, fullSnapshot) ?? body?.no ?? body?.name ?? body?.summary ?? body?.clientName ?? body?.driverName ?? null);
                const docDate = (Array.isArray(fullSnapshot) ? fullSnapshot[0] : fullSnapshot)?.date;
                const summary = baseSummary != null ? String(baseSummary) + (0, local_day_1.backdateNote)(docDate) : null;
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
        }));
    }
};
exports.AuditInterceptor = AuditInterceptor;
exports.AuditInterceptor = AuditInterceptor = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AuditInterceptor);
//# sourceMappingURL=audit.interceptor.js.map