"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isCartonRecovery = exports.SHIP_KIND_LABEL = exports.SHIP_KINDS = exports.SHIPPING_EXPENSE_TX_TYPE = exports.DEAL_FREIGHT_TX_TYPE = exports.FREIGHT_TX_TYPE = void 0;
exports.shipKindOf = shipKindOf;
exports.computeVehicleProfits = computeVehicleProfits;
const activity_1 = require("./activity");
const cartons_account_1 = require("./cartons-account");
exports.FREIGHT_TX_TYPE = 'ناولون';
exports.DEAL_FREIGHT_TX_TYPE = 'ناولون خارجي';
exports.SHIPPING_EXPENSE_TX_TYPE = 'مصروف شحن';
exports.SHIP_KINDS = ['LOADING', 'SHIFTING', 'EVICTION', 'OTHER'];
exports.SHIP_KIND_LABEL = {
    LOADING: 'تحميل', SHIFTING: 'شفتنة', EVICTION: 'تطريد', OTHER: 'مصاريف',
};
const isCartonRecovery = (name, kind) => kind !== 'PURCHASE' && (0, cartons_account_1.isCartonName)(name);
exports.isCartonRecovery = isCartonRecovery;
function shipKindOf(t) {
    if (t.shipKind && exports.SHIP_KINDS.includes(t.shipKind))
        return t.shipKind;
    const n = (t.category?.name ?? '').trim();
    if (n.includes('تحميل'))
        return 'LOADING';
    if (n.includes('شفتنة'))
        return 'SHIFTING';
    if (n.includes('تطريد'))
        return 'EVICTION';
    return 'OTHER';
}
async function computeVehicleProfits(prisma, where) {
    const manifests = await prisma.manifest.findMany({
        where,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        select: {
            id: true, uid: true, no: true, date: true, clientName: true,
            vehicleNo: true, trailerNo: true, vehicleLabel: true, driverName: true, vehicleSource: true, shiftCartons: true,
            invoice: {
                select: {
                    id: true, uid: true, no: true, kind: true, currency: true,
                    _count: { select: { manifests: true } },
                    manifests: { select: { shiftCartons: true } },
                    transactions: {
                        where: { type: { in: [exports.FREIGHT_TX_TYPE, activity_1.INVOICE_CONTRACTOR_FREIGHT_TYPE] } },
                        select: { uid: true, type: true, date: true, cashOut: true, cashIn: true, credit: true, note: true, party: { select: { name: true } }, treasury: { select: { name: true } } },
                        orderBy: [{ date: 'asc' }, { id: 'asc' }],
                    },
                    charges: {
                        where: { manifestId: null },
                        select: { uid: true, qty: true, price: true, note: true, chargeType: { select: { name: true } } },
                    },
                },
            },
            deal: {
                select: {
                    uid: true, no: true,
                    _count: { select: { manifests: true } },
                    manifests: { select: { shiftCartons: true } },
                    transactions: {
                        where: { type: exports.DEAL_FREIGHT_TX_TYPE },
                        select: { uid: true, date: true, cashOut: true, cashIn: true, note: true, treasury: { select: { name: true } } },
                        orderBy: [{ date: 'asc' }, { id: 'asc' }],
                    },
                    charges: {
                        where: { manifestId: null },
                        select: { uid: true, qty: true, price: true, note: true, chargeType: { select: { name: true } } },
                    },
                },
            },
            charges: {
                select: {
                    uid: true, qty: true, price: true, note: true,
                    chargeType: { select: { name: true } },
                    invoice: { select: { uid: true, no: true, kind: true } },
                },
            },
            dealCharges: {
                select: {
                    uid: true, qty: true, price: true, note: true,
                    chargeType: { select: { name: true } },
                    deal: { select: { no: true } },
                },
            },
            driverTrips: { select: { uid: true, driverName: true, agreedFreight: true, departureDate: true, arrivalDate: true } },
            transactions: {
                select: {
                    uid: true, date: true, type: true, note: true, shipKind: true, manifestAuto: true,
                    debit: true, credit: true, cashIn: true, cashOut: true, expAmt: true,
                    category: { select: { name: true, vehicleLink: true } },
                    party: { select: { uid: true, name: true } },
                    clearanceAgent: { select: { uid: true, name: true } },
                    treasury: { select: { name: true } },
                },
                orderBy: [{ date: 'asc' }, { id: 'asc' }],
            },
        },
    });
    return manifests.map((m) => {
        const revenue = [];
        const sign = (kind) => (kind === 'PURCHASE' ? -1 : 1);
        for (const c of m.charges) {
            if ((0, exports.isCartonRecovery)(c.chargeType.name, c.invoice?.kind) && !(m.shiftCartons > 0))
                continue;
            revenue.push({
                id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
                total: sign(c.invoice?.kind) * c.qty * c.price, note: c.note, invoiceNo: c.invoice?.no ?? null,
            });
        }
        for (const c of m.dealCharges) {
            if ((0, exports.isCartonRecovery)(c.chargeType.name) && !(m.shiftCartons > 0))
                continue;
            revenue.push({
                id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
                total: c.qty * c.price, note: c.note, invoiceNo: c.deal?.no ?? null,
            });
        }
        const soleVehicle = !!m.invoice && m.invoice._count.manifests === 1;
        const unassigned = [];
        const shiftingLine = (c, siblings, docNo) => {
            if (!(m.shiftCartons > 0))
                return;
            const cartons = siblings.reduce((s, x) => s + (x.shiftCartons || 0), 0);
            const base = Math.max(cartons, c.qty > 1 ? c.qty : 0);
            const part = Math.min(1, m.shiftCartons / base);
            const rest = Math.max(0, 1 - cartons / base);
            const line = (ratio) => ({
                id: c.uid, name: c.chargeType.name, note: c.note, invoiceNo: docNo, total: c.qty * c.price * ratio,
                ...(c.qty > 1 ? { qty: c.qty * ratio, price: c.price } : { qty: 1, price: c.qty * c.price * ratio }),
            });
            revenue.push(line(part));
            if (rest > 1e-6)
                unassigned.push(line(rest));
        };
        for (const c of m.invoice?.charges ?? []) {
            if ((0, exports.isCartonRecovery)(c.chargeType.name, m.invoice?.kind)) {
                shiftingLine(c, m.invoice.manifests, m.invoice.no);
                continue;
            }
            const line = {
                id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
                total: sign(m.invoice?.kind) * c.qty * c.price, note: c.note, invoiceNo: m.invoice?.no ?? null,
            };
            (soleVehicle ? revenue : unassigned).push(line);
        }
        const soleDealVehicle = !!m.deal && m.deal._count.manifests === 1;
        for (const c of m.deal?.charges ?? []) {
            if ((0, exports.isCartonRecovery)(c.chargeType.name)) {
                shiftingLine(c, m.deal.manifests, m.deal.no);
                continue;
            }
            const line = {
                id: c.uid, name: c.chargeType.name, qty: c.qty, price: c.price,
                total: c.qty * c.price, note: c.note, invoiceNo: m.deal?.no ?? null,
            };
            (soleDealVehicle ? revenue : unassigned).push(line);
        }
        const rentLines = m.driverTrips.map((t) => ({
            id: t.uid, driverName: t.driverName, amount: t.agreedFreight || 0,
            departureDate: t.departureDate, arrivalDate: t.arrivalDate,
        }));
        const customsLines = m.transactions
            .filter((t) => t.type === 'جمارك')
            .map((t) => ({ id: t.uid, date: t.date, amount: t.credit || 0, office: t.clearanceAgent ?? t.party, note: t.note }));
        const amountOf = (t) => (t.cashOut || 0) - (t.cashIn || 0) || t.expAmt || t.debit || 0;
        const expenseRows = m.transactions.filter((t) => t.type.startsWith('مصروف') && t.type !== 'مصروف على عميل');
        const isShip = (t) => t.type === exports.SHIPPING_EXPENSE_TX_TYPE;
        const toLine = (t) => ({
            id: t.uid, date: t.date,
            category: isShip(t) ? exports.SHIP_KIND_LABEL[shipKindOf(t)] : t.category?.name ?? null,
            kind: shipKindOf(t),
            amount: amountOf(t),
            auto: !!t.manifestAuto,
            note: t.note, treasury: t.treasury?.name ?? (isShip(t) && t.party ? `على حساب ${t.party.name}` : null),
        });
        const vehicleExpenses = expenseRows.filter((t) => isShip(t) || t.category?.vehicleLink).map(toLine);
        const otherExpenses = expenseRows.filter((t) => !isShip(t) && !t.category?.vehicleLink).map(toLine);
        const share = m.invoice ? 1 / Math.max(1, m.invoice._count.manifests) : 0;
        const freightLines = m.invoice?.kind === 'SALE'
            ? m.invoice.transactions.map((t) => ({
                id: t.uid, date: t.date,
                amount: (t.type === activity_1.INVOICE_CONTRACTOR_FREIGHT_TYPE ? t.credit || 0 : (t.cashOut || 0) - (t.cashIn || 0)) * share,
                note: t.note, treasury: t.type === activity_1.INVOICE_CONTRACTOR_FREIGHT_TYPE ? t.party?.name ?? null : t.treasury?.name ?? null, invoiceNo: m.invoice.no,
            }))
            : [];
        const dealShare = m.deal ? 1 / Math.max(1, m.deal._count.manifests) : 0;
        for (const t of m.deal?.transactions ?? []) {
            freightLines.push({
                id: t.uid, date: t.date, amount: ((t.cashOut || 0) - (t.cashIn || 0)) * dealShare,
                note: t.note, treasury: t.treasury?.name ?? null, invoiceNo: m.deal.no,
            });
        }
        const sum = (xs) => xs.reduce((s, x) => s + x.amount, 0);
        const byCategory = new Map();
        for (const e of vehicleExpenses) {
            const k = e.category ?? 'أخرى';
            byCategory.set(k, (byCategory.get(k) ?? 0) + e.amount);
        }
        const revenueTotal = revenue.reduce((s, l) => s + l.total, 0);
        const rent = sum(rentLines);
        const customs = sum(customsLines);
        const vehicleCosts = sum(vehicleExpenses);
        const freight = sum(freightLines);
        const costs = rent + customs + vehicleCosts + freight;
        return {
            id: m.uid,
            no: m.no,
            date: m.date,
            clientName: m.clientName,
            vehicleNo: m.vehicleNo,
            trailerNo: m.trailerNo,
            vehicleLabel: m.vehicleLabel,
            driverName: m.driverName,
            vehicleSource: m.vehicleSource,
            invoice: m.invoice ? { id: m.invoice.uid, no: m.invoice.no, kind: m.invoice.kind, currency: m.invoice.currency } : null,
            deal: m.deal ? { id: m.deal.uid, no: m.deal.no } : null,
            revenue,
            revenueTotal,
            unassignedCharges: unassigned,
            rent: { total: rent, lines: rentLines },
            customs: { total: customs, lines: customsLines },
            freight: { total: freight, lines: freightLines, shared: (!!m.invoice && share < 1) || (!!m.deal && dealShare < 1) },
            vehicleExpenses: {
                total: vehicleCosts,
                lines: vehicleExpenses,
                byCategory: [...byCategory.entries()].map(([name, total]) => ({ name, total })),
            },
            otherExpenses: { total: sum(otherExpenses), lines: otherExpenses },
            costs,
            profit: revenueTotal - costs,
        };
    });
}
//# sourceMappingURL=vehicle-profit.js.map