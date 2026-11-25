-- التصفية برأس المال: عربية (فاتورة شراء) بتطلع على كذا فاتورة بيع، ونصيب كل بيعة في حساب الاسم
CREATE TABLE "PartnerTruck" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "partnerId" INTEGER NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerTruck_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PartnerTruck_uid_key" ON "PartnerTruck"("uid");
CREATE UNIQUE INDEX "PartnerTruck_partnerId_invoiceId_key" ON "PartnerTruck"("partnerId", "invoiceId");
CREATE INDEX "PartnerTruck_invoiceId_idx" ON "PartnerTruck"("invoiceId");

ALTER TABLE "PartnerTruck" ADD CONSTRAINT "PartnerTruck_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PartnerTruck" ADD CONSTRAINT "PartnerTruck_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD COLUMN "partnerTruckId" INTEGER;
ALTER TABLE "Transaction" ADD COLUMN "partnerTruckSaleId" INTEGER;
CREATE UNIQUE INDEX "Transaction_partnerTruckId_partnerTruckSaleId_key" ON "Transaction"("partnerTruckId", "partnerTruckSaleId");
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_partnerTruckId_fkey" FOREIGN KEY ("partnerTruckId") REFERENCES "PartnerTruck"("id") ON DELETE CASCADE ON UPDATE CASCADE;
