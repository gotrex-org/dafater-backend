// حركة تتبني من مستند (فاتورة، بيع خارجي، مرتجع، خصم، نقلة مقاول، تصفية) لا تتعدّل ولا
// تتحذف من شاشة الحركات: المستند يعيد بناء حركاته عند أي حفظ، فالتعديل المباشر يجعل الكشف
// مختلفاً عن المستند ثم يضيع بدون تنبيه. الملاحظة فقط مسموحة.
type OwnedTxn = {
  type?: string | null;
  groupId?: string | null;
  clearanceAgentId?: number | null;
  invoiceId?: number | null;
  dealId?: number | null;
  returnId?: number | null;
  discountId?: number | null;
  contractorTripId?: number | null;
  contractorLoadId?: number | null;
  partnerItemId?: number | null;
  partnerCapitalId?: number | null;
  partnerPaymentId?: number | null;
  partnerVehicleId?: number | null;
  partnerManifestId?: number | null;
  partnerTruckId?: number | null;
  manifestAuto?: string | null;
};

const CLEARANCE_TYPES = ['جمارك', 'سداد مخلّص'];

/** اسم الشاشة التي تتعدّل منها الحركة، أو null لو الحركة مستقلة. */
export function txnOwner(t: OwnedTxn): string | null {
  if (t.invoiceId) return 'الفاتورة';
  if (t.dealId) return 'عملية البيع الخارجي';
  if (t.returnId) return 'المرتجع';
  if (t.discountId) return 'شاشة الخصومات';
  if (t.manifestAuto) return 'كشف العربية';
  if (t.contractorTripId || t.contractorLoadId) return 'نقلة المقاول';
  if (t.partnerItemId || t.partnerCapitalId || t.partnerPaymentId || t.partnerVehicleId || t.partnerManifestId || t.partnerTruckId) {
    return 'التصفية';
  }
  // التخليص النقدي رجلين (مصروف + دفعة) بعملتين، ويتعدّلوا مع بعض من شاشة التخليص.
  if (t.groupId && t.type && CLEARANCE_TYPES.includes(t.type)) return 'شاشة التخليص';
  return null;
}
