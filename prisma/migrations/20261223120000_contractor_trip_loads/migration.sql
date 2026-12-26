-- حمولة النقلة على فواتير شراء حقيقية: سطر لكل (فاتورة، صنف) بكميته ونصيبه من الناولون.
CREATE TABLE "ContractorTripLoad" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "tripId" INTEGER NOT NULL,
    "invoiceId" INTEGER,
    "productId" INTEGER,
    "qty" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "ContractorTripLoad_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ContractorTripLoad_uid_key" ON "ContractorTripLoad"("uid");
CREATE INDEX "ContractorTripLoad_tripId_idx" ON "ContractorTripLoad"("tripId");
CREATE INDEX "ContractorTripLoad_invoiceId_productId_idx" ON "ContractorTripLoad"("invoiceId", "productId");
ALTER TABLE "ContractorTripLoad" ADD CONSTRAINT "ContractorTripLoad_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "ContractorTrip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContractorTripLoad" ADD CONSTRAINT "ContractorTripLoad_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContractorTripLoad" ADD CONSTRAINT "ContractorTripLoad_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- النقلة بقى ليها حركة لكل سطر حمولة.
DROP INDEX "Transaction_contractorTripId_key";
CREATE INDEX "Transaction_contractorTripId_idx" ON "Transaction"("contractorTripId");
ALTER TABLE "Transaction" ADD COLUMN "contractorLoadId" INTEGER;
CREATE UNIQUE INDEX "Transaction_contractorLoadId_key" ON "Transaction"("contractorLoadId");
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_contractorLoadId_fkey" FOREIGN KEY ("contractorLoadId") REFERENCES "ContractorTripLoad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
