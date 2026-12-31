-- الصنف في المستند ممكن يتختار على أجزاء: كل جزء سطر لوحده بكميته، والباقي متاح للاختيار.
-- مجموع الأجزاء بيتراجع في الكود (settlement/item-split.ts) تحت قفل على الاسم.
DROP INDEX "PartnerItem_partnerId_invoiceId_productId_key";
DROP INDEX "PartnerItem_partnerId_dealId_productId_key";
CREATE INDEX "PartnerItem_partnerId_idx" ON "PartnerItem"("partnerId");
