-- ناولون صنف الفاتورة على مقاول بدل الخزنة، ومعاه دفعة اختيارية من خزنة.
ALTER TABLE "InvoiceItem" ADD COLUMN "freightContractorId" INTEGER;
ALTER TABLE "InvoiceItem" ADD COLUMN "freightPaid" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_freightContractorId_fkey" FOREIGN KEY ("freightContractorId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "InvoiceItem_freightContractorId_idx" ON "InvoiceItem"("freightContractorId");
