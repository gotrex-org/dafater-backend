-- تصفية شحن: نسبة من صافي ربح كل عربية (كشف عربية) يختارها المالك.
ALTER TYPE "ShareBasis" ADD VALUE 'SHIPPING';

ALTER TABLE "Partner" ADD COLUMN "shippingPercent" DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE TABLE "PartnerManifest" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "partnerId" INTEGER NOT NULL,
    "manifestId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PartnerManifest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PartnerManifest_uid_key" ON "PartnerManifest"("uid");
CREATE INDEX "PartnerManifest_manifestId_idx" ON "PartnerManifest"("manifestId");
CREATE UNIQUE INDEX "PartnerManifest_partnerId_manifestId_key" ON "PartnerManifest"("partnerId", "manifestId");
ALTER TABLE "PartnerManifest" ADD CONSTRAINT "PartnerManifest_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PartnerManifest" ADD CONSTRAINT "PartnerManifest_manifestId_fkey" FOREIGN KEY ("manifestId") REFERENCES "Manifest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD COLUMN "partnerManifestId" INTEGER;
CREATE UNIQUE INDEX "Transaction_partnerManifestId_key" ON "Transaction"("partnerManifestId");
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_partnerManifestId_fkey" FOREIGN KEY ("partnerManifestId") REFERENCES "PartnerManifest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- مفتاح الحفاظ على وقت إدخال الحركة (txn_keep_entry_time) يشمل مصدر تصفية الشحن.
CREATE OR REPLACE FUNCTION txn_entry_key(t "Transaction") RETURNS text AS $$
  SELECT format('%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s',
    t."type", t."treasuryId", t."treasuryId2", t."partyId", t."invoiceId", t."dealId", t."returnId",
    t."discountId", t."partnerItemId", t."partnerCapitalId", t."partnerPaymentId", t."partnerVehicleId",
    t."partnerTruckId", t."partnerTruckSaleId", t."partnerManifestId");
$$ LANGUAGE sql IMMUTABLE;
