"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.txnOwner = txnOwner;
const CLEARANCE_TYPES = ['جمارك', 'سداد مخلّص'];
function txnOwner(t) {
    if (t.invoiceId)
        return 'الفاتورة';
    if (t.dealId)
        return 'عملية البيع الخارجي';
    if (t.returnId)
        return 'المرتجع';
    if (t.discountId)
        return 'شاشة الخصومات';
    if (t.manifestAuto)
        return 'كشف العربية';
    if (t.contractorTripId || t.contractorLoadId)
        return 'نقلة المقاول';
    if (t.partnerItemId || t.partnerCapitalId || t.partnerPaymentId || t.partnerVehicleId || t.partnerManifestId || t.partnerTruckId) {
        return 'التصفية';
    }
    if (t.groupId && t.type && CLEARANCE_TYPES.includes(t.type))
        return 'شاشة التخليص';
    return null;
}
//# sourceMappingURL=txn-owner.js.map