"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERM = exports.CASH_TARGETS = void 0;
exports.roleFor = roleFor;
exports.mayPost = mayPost;
exports.entryHash = entryHash;
exports.stateOf = stateOf;
const crypto_1 = require("crypto");
const transactions_dto_1 = require("../../transactions/dto/transactions.dto");
exports.CASH_TARGETS = ['client', 'supplier', 'warehouse', 'external', 'settlement', 'custody'];
function roleFor(dto) {
    if (dto.type === transactions_dto_1.EntryType.COLLECT)
        return 'CLIENT';
    if (dto.type === transactions_dto_1.EntryType.PAY_SUPPLIER)
        return 'SUPPLIER';
    if (dto.type !== transactions_dto_1.EntryType.CASH)
        return null;
    return dto.cashTarget === 'client' ? 'CLIENT' : dto.cashTarget === 'supplier' ? 'SUPPLIER' : dto.cashTarget === 'custody' ? 'PERSON' : null;
}
exports.PERM = {
    [transactions_dto_1.EntryType.COLLECT]: 'entry.collect',
    [transactions_dto_1.EntryType.PAY_SUPPLIER]: 'entry.pay',
    [transactions_dto_1.EntryType.CASH]: 'entry.expense',
    [transactions_dto_1.EntryType.TRANSFER]: 'entry.transfer',
};
function mayPost(type, user) {
    const perm = exports.PERM[type];
    return !!perm && (user.admin || (user.views.includes('entry') && user.views.includes(perm)));
}
function entryHash(dto) {
    const pairs = Object.entries(dto).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
    return (0, crypto_1.createHash)('sha256').update(JSON.stringify(pairs)).digest('hex');
}
function stateOf(e, now = new Date()) {
    if (e.status === 'PENDING')
        return e.expiresAt <= now ? 'expired' : 'pending';
    return e.status.toLowerCase();
}
//# sourceMappingURL=entry-rules.js.map