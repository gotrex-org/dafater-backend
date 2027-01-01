"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeStock = computeStock;
exports.assertSaleStock = assertSaleStock;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
async function computeStock(db, productId, warehouseId, excludeInvoiceId) {
    const items = await db.invoiceItem.findMany({
        where: {
            productId,
            invoice: { warehouseId, fake: false, pending: false },
            ...(excludeInvoiceId ? { invoiceId: { not: excludeInvoiceId } } : {}),
        },
        select: { qty: true, invoice: { select: { kind: true } } },
    });
    let qty = 0;
    for (const it of items)
        qty += it.invoice.kind === 'PURCHASE' ? it.qty : -it.qty;
    const returnItems = await db.returnItem.findMany({
        where: { productId, return: { warehouseId } },
        select: { qty: true, return: { select: { kind: true } } },
    });
    for (const it of returnItems)
        qty += it.return.kind === 'SALE' ? it.qty : -it.qty;
    const adj = await db.adjustment.aggregate({
        where: { productId, warehouseId },
        _sum: { qty: true },
    });
    qty += adj._sum.qty || 0;
    const loans = await db.loan.findMany({
        where: { productId, warehouseId },
        select: { qty: true, returnedQty: true },
    });
    for (const loan of loans) {
        qty -= loan.qty;
        qty += loan.returnedQty ?? 0;
    }
    return qty;
}
const EPS = 1e-9;
const fmtQty = (n) => Number(n.toFixed(3)).toLocaleString('en-US');
async function assertSaleStock(db, args) {
    if (args.kind !== client_1.InvoiceKind.SALE)
        return;
    const products = await db.product.findMany({
        where: { uid: { in: [...new Set(args.items.map((i) => i.productId))] } },
        select: { id: true, uid: true, name: true, service: true },
    });
    const byUid = new Map(products.map((p) => [p.uid, p]));
    const need = new Map();
    for (const it of args.items) {
        const p = byUid.get(it.productId);
        if (!p || p.service || !(it.qty > 0))
            continue;
        need.set(p.id, (need.get(p.id) ?? 0) + it.qty);
    }
    const before = new Map();
    if (args.previous?.effective && args.previous.warehouseId === args.warehouseId) {
        for (const it of args.previous.items)
            before.set(it.productId, (before.get(it.productId) ?? 0) + it.qty);
    }
    const short = [];
    for (const [productId, qty] of need) {
        if (qty <= (before.get(productId) ?? 0) + EPS)
            continue;
        const available = await computeStock(db, productId, args.warehouseId, args.invoiceId);
        if (qty > available + EPS) {
            const name = products.find((p) => p.id === productId)?.name ?? '';
            short.push(`${name}: المطلوب ${fmtQty(qty)} والمتاح ${fmtQty(Math.max(available, 0))}`);
        }
    }
    if (short.length) {
        throw new common_1.BadRequestException(`الرصيد في المخزن لا يكفي. ${short.join(' · ')}. يمكن حفظ الفاتورة معلقة وترحيلها عند توفر الرصيد`);
    }
}
//# sourceMappingURL=stock.js.map