-- الخصم بالنسبة: النسبة وفترة المشتريات محفوظين، فيتحسب المبلغ من جديد لو فواتير الفترة اتعدلت.
ALTER TABLE "Discount" ADD COLUMN "percent" DOUBLE PRECISION;
ALTER TABLE "Discount" ADD COLUMN "periodFrom" TIMESTAMP(3);
ALTER TABLE "Discount" ADD COLUMN "periodTo" TIMESTAMP(3);
