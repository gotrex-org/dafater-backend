"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LOADING_PAY_TYPE = exports.LOADING_ACCOUNT_NAME = void 0;
exports.loadingAccount = loadingAccount;
exports.LOADING_ACCOUNT_NAME = 'العمالة';
exports.LOADING_PAY_TYPE = 'سداد عمالة';
async function loadingAccount(db) {
    const select = { id: true, uid: true, name: true, opening: true };
    const found = await db.party.findFirst({ where: { role: 'LOADING' }, orderBy: { id: 'asc' }, select });
    if (found)
        return found;
    return db.party.create({ data: { name: exports.LOADING_ACCOUNT_NAME, role: 'LOADING' }, select });
}
//# sourceMappingURL=loading-account.js.map