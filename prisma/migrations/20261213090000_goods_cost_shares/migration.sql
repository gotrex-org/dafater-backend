-- توزيع «مصروف بضاعة» على أصناف فواتير الشراء، بدل زيادته على ناولون البند
CREATE TABLE "GoodsCostShare" (
    "id" SERIAL NOT NULL,
    "transactionId" INTEGER NOT NULL,
    "invoiceId" INTEGER,
    "productId" INTEGER,
    "fraction" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "GoodsCostShare_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "GoodsCostShare_transactionId_idx" ON "GoodsCostShare"("transactionId");
CREATE INDEX "GoodsCostShare_productId_idx" ON "GoodsCostShare"("productId");
ALTER TABLE "GoodsCostShare" ADD CONSTRAINT "GoodsCostShare_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoodsCostShare" ADD CONSTRAINT "GoodsCostShare_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "GoodsCostShare" ADD CONSTRAINT "GoodsCostShare_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
