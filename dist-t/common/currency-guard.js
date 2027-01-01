"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertCashCurrency = assertCashCurrency;
exports.assertCashTreasury = assertCashTreasury;
exports.assertLineCashTreasury = assertLineCashTreasury;
const common_1 = require("@nestjs/common");
function assertCashCurrency(partyCurrency, treasuryCurrency, hasRate = false) {
    const party = partyCurrency ?? 'EGP';
    const treasury = treasuryCurrency ?? 'EGP';
    if (party === treasury)
        return;
    if (party === 'USD') {
        throw new common_1.BadRequestException('لا يمكن تسجيل مبلغ بالدولار في خزنة بالجنيه. الدفع لمورد الدولار يتم عن طريق الوكيل، أو من خزنة بالدولار');
    }
    if (!hasRate) {
        throw new common_1.BadRequestException('لا يمكن تسجيل مبلغ بالجنيه في خزنة بالدولار بدون سعر الدولار');
    }
}
function assertCashTreasury(amount, treasury, message = 'حددت مبلغاً نقدياً. اختر الخزنة التي يخرج منها المبلغ أو يدخل إليها') {
    if ((amount || 0) > 0 && !treasury)
        throw new common_1.BadRequestException(message);
}
function assertLineCashTreasury(items, docTreasury) {
    items.forEach((it, i) => {
        const freightCash = it.freightContractorId ? it.freightPaid ?? 0 : it.freight;
        assertCashTreasury(freightCash, it.freightTreasuryId ?? docTreasury, `الصنف رقم ${i + 1}: حددت ناولوناً. اختر الخزنة التي يخرج منها الناولون`);
        assertCashTreasury(it.tea, it.teaTreasuryId ?? docTreasury, `الصنف رقم ${i + 1}: حددت شاياً. اختر الخزنة التي يخرج منها الشاي`);
    });
}
//# sourceMappingURL=currency-guard.js.map