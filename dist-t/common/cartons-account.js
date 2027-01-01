"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isCartonName = exports.DEFAULT_SHIFT_LABOR = exports.DEFAULT_CARTON_PRICE = exports.CARTONS_TOPUP_TYPE = exports.CARTONS_ACCOUNT_NAME = void 0;
exports.cartonsAccount = cartonsAccount;
exports.CARTONS_ACCOUNT_NAME = 'رصيد الكراتين';
exports.CARTONS_TOPUP_TYPE = 'رصيد كراتين';
exports.DEFAULT_CARTON_PRICE = 15;
exports.DEFAULT_SHIFT_LABOR = 5;
const isCartonName = (name) => /شفتن[ةه]|كراتين/.test(name ?? '');
exports.isCartonName = isCartonName;
async function cartonsAccount(db) {
    const select = { id: true, uid: true, name: true, opening: true };
    const found = await db.party.findFirst({ where: { role: 'CARTONS' }, orderBy: { id: 'asc' }, select });
    if (found)
        return found;
    return db.party.create({ data: { name: exports.CARTONS_ACCOUNT_NAME, role: 'CARTONS' }, select });
}
//# sourceMappingURL=cartons-account.js.map