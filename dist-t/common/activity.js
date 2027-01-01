"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.INVOICE_CONTRACTOR_FREIGHT_TYPE = exports.INVOICE_CHARGES_TX_TYPE = exports.SHIPPING_TX_TYPES = void 0;
exports.registerActivityMiddleware = registerActivityMiddleware;
exports.shippingPortion = shippingPortion;
exports.SHIPPING_TX_TYPES = [
    'جمارك',
    'سداد مخلّص',
    'driverFreight',
    'ناولون سائق على مورد',
    'driverTea',
    'driverDelay',
    'driverWeightDiff',
    'driverAdvance',
    'سلفة سائق',
    'truckDelay',
    'truckWeightDiff',
    'بنود شحن',
    'مصروف شحن',
];
const SHIPPING_SET = new Set(exports.SHIPPING_TX_TYPES);
exports.INVOICE_CHARGES_TX_TYPE = 'بنود شحن';
exports.INVOICE_CONTRACTOR_FREIGHT_TYPE = 'ناولون فاتورة على مقاول';
async function stampActivity(prisma, d) {
    if (!d || d.activity !== undefined)
        return;
    const catId = d.categoryId ?? d.category?.connect?.id;
    const catUid = d.category?.connect?.uid;
    const cat = catId || catUid
        ? await prisma.expenseCategory.findUnique({
            where: catId ? { id: catId } : { uid: catUid },
            select: { activity: true },
        })
        : null;
    let a = 'TRADE';
    if (SHIPPING_SET.has(d.type))
        a = 'SHIPPING';
    else if (d.type === 'مصروف مخزن')
        a = cat?.activity ?? 'SHIPPING';
    else if (cat)
        a = cat.activity;
    const onVehicle = d.manifestId != null || d.manifest?.connect != null;
    if (a === 'TRADE' && onVehicle && typeof d.type === 'string' && d.type.startsWith('مصروف'))
        a = 'SHIPPING';
    d.activity = a;
    if (a === 'SHARED' && d.shippingPct == null) {
        const cfg = await prisma.config.findUnique({ where: { id: 1 }, select: { salaryShippingPct: true } });
        d.shippingPct = cfg?.salaryShippingPct ?? 50;
    }
}
function registerActivityMiddleware(prisma) {
    prisma.$use(async (params, next) => {
        if (params.model === 'Transaction' && (params.action === 'create' || params.action === 'createMany')) {
            const data = params.args?.data;
            const rows = Array.isArray(data) ? data : [data];
            for (const row of rows)
                await stampActivity(prisma, row);
        }
        return next(params);
    });
}
function shippingPortion(amount, activity, shippingPct) {
    if (activity === 'SHIPPING')
        return amount;
    if (activity === 'SHARED')
        return amount * ((shippingPct ?? 50) / 100);
    return 0;
}
//# sourceMappingURL=activity.js.map