"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.docShifting = docShifting;
exports.lastShiftRates = lastShiftRates;
exports.autoCartons = autoCartons;
exports.shiftPreview = shiftPreview;
exports.syncManifestCosts = syncManifestCosts;
exports.syncDocCosts = syncDocCosts;
const loading_account_1 = require("./loading-account");
const cartons_account_1 = require("./cartons-account");
const vehicle_profit_1 = require("./vehicle-profit");
const round = (n) => Math.round(n * 1000) / 1000;
async function docShifting(db, doc) {
    const select = { qty: true, price: true, chargeType: { select: { name: true } } };
    const charges = doc.invoiceId != null
        ? await db.invoiceCharge.findMany({ where: { invoiceId: doc.invoiceId, invoice: { kind: 'SALE', fake: false, pending: false } }, select })
        : doc.dealId != null
            ? await db.dealCharge.findMany({ where: { dealId: doc.dealId }, select })
            : [];
    const mine = charges.filter((c) => (0, cartons_account_1.isCartonName)(c.chargeType.name) && c.qty * c.price > 0);
    const total = mine.reduce((s, c) => s + c.qty * c.price, 0);
    const qty = mine.reduce((s, c) => s + c.qty, 0);
    return { qty: qty > 1 ? qty : 0, total };
}
async function lastShiftRates(db) {
    const last = await db.manifest.findFirst({
        where: { shiftCartons: { gt: 0 }, shiftPrice: { not: null } },
        orderBy: { updatedAt: 'desc' }, select: { shiftPrice: true, shiftLabor: true },
    });
    return { price: last?.shiftPrice ?? cartons_account_1.DEFAULT_CARTON_PRICE, labor: last?.shiftLabor ?? cartons_account_1.DEFAULT_SHIFT_LABOR };
}
function autoCartons(charge, others, load) {
    if (!(charge.total > 0))
        return 0;
    if (!charge.qty)
        return round(load);
    const left = Math.max(0, charge.qty - others.cartons);
    return round(others.count > 0 ? Math.min(left, load) : left);
}
async function shiftPreview(db, doc, load, excludeId) {
    const charge = await docShifting(db, doc);
    const others = doc.invoiceId != null || doc.dealId != null
        ? await db.manifest.findMany({
            where: { ...(doc.invoiceId != null ? { invoiceId: doc.invoiceId } : { dealId: doc.dealId }), ...(excludeId ? { NOT: { id: excludeId } } : {}) },
            select: { shiftCartons: true },
        })
        : [];
    const used = others.reduce((s, m) => s + m.shiftCartons, 0);
    return { ...charge, usedElsewhere: used, cartons: autoCartons(charge, { count: others.length, cartons: used }, load), ...(await lastShiftRates(db)) };
}
const loadOf = (items) => items.reduce((s, it) => s + (it.qty || 0), 0);
async function rebuildRows(db, manifestId, createdById) {
    const m = await db.manifest.findUnique({
        where: { id: manifestId },
        select: { id: true, date: true, loadingAmount: true, shiftCartons: true, shiftPrice: true, shiftLabor: true },
    });
    if (!m)
        return;
    const cartons = m.shiftCartons || 0;
    const amounts = {
        LOADING: m.loadingAmount || 0,
        SHIFT_CARTONS: cartons * (m.shiftPrice || 0),
        SHIFT_LABOR: cartons * (m.shiftLabor || 0),
    };
    for (const key of Object.keys(amounts)) {
        const amount = round(amounts[key]);
        const where = { manifestId_manifestAuto: { manifestId: m.id, manifestAuto: key } };
        if (!(amount > 0)) {
            await db.transaction.deleteMany({ where: { manifestId: m.id, manifestAuto: key } });
            continue;
        }
        const acc = key === 'SHIFT_CARTONS' ? await (0, cartons_account_1.cartonsAccount)(db) : await (0, loading_account_1.loadingAccount)(db);
        const data = {
            date: m.date, partyId: acc.id, credit: amount, expAmt: amount,
            note: key === 'LOADING' ? null
                : key === 'SHIFT_CARTONS' ? `شفتنة ${cartons} كرتونة × ${m.shiftPrice}`
                    : `عمالة شفتنة ${cartons} كرتونة × ${m.shiftLabor}`,
        };
        const exists = await db.transaction.findUnique({ where, select: { id: true } });
        if (exists)
            await db.transaction.update({ where, data });
        else {
            await db.transaction.create({
                data: {
                    ...data, type: vehicle_profit_1.SHIPPING_EXPENSE_TX_TYPE, shipKind: key === 'LOADING' ? 'LOADING' : 'SHIFTING',
                    manifestId: m.id, manifestAuto: key, ...(createdById ? { createdById } : {}),
                },
            });
        }
    }
}
async function syncManifestCosts(prisma, manifestId, createdById) {
    const m = await prisma.manifest.findUnique({ where: { id: manifestId }, select: { invoiceId: true, dealId: true } });
    if (!m)
        return;
    if (m.invoiceId != null || m.dealId != null)
        return syncDocCosts(prisma, m, createdById);
    await syncSet(prisma, [manifestId], m, createdById);
}
async function syncDocCosts(prisma, doc, createdById) {
    const list = await prisma.manifest.findMany({
        where: doc.invoiceId != null ? { invoiceId: doc.invoiceId } : { dealId: doc.dealId },
        orderBy: { id: 'asc' }, select: { id: true },
    });
    if (list.length)
        await syncSet(prisma, list.map((x) => x.id), doc, createdById);
}
async function syncSet(prisma, ids, doc, createdById) {
    await prisma.$transaction(async (db) => {
        const charge = await docShifting(db, doc);
        const rows = await db.manifest.findMany({
            where: { id: { in: ids } }, orderBy: { id: 'asc' },
            select: { id: true, shiftMode: true, shiftCartons: true, shiftPrice: true, shiftLabor: true, items: { select: { qty: true } } },
        });
        let used = rows.filter((r) => r.shiftMode === 'MANUAL').reduce((s, r) => s + r.shiftCartons, 0);
        let rates = null;
        for (const r of rows) {
            let cartons = r.shiftMode === 'MANUAL' ? r.shiftCartons : 0;
            if (r.shiftMode === 'AUTO') {
                cartons = autoCartons(charge, { count: rows.length - 1, cartons: used }, loadOf(r.items));
                used += cartons;
            }
            const data = {};
            if (cartons !== r.shiftCartons)
                data.shiftCartons = cartons;
            if (cartons > 0 && (r.shiftPrice == null || r.shiftLabor == null)) {
                rates ??= await lastShiftRates(db);
                if (r.shiftPrice == null)
                    data.shiftPrice = rates.price;
                if (r.shiftLabor == null)
                    data.shiftLabor = rates.labor;
            }
            if (Object.keys(data).length)
                await db.manifest.update({ where: { id: r.id }, data });
            await rebuildRows(db, r.id, createdById);
        }
    });
}
//# sourceMappingURL=manifest-costs.js.map