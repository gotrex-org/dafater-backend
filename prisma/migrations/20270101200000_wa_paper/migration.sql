-- إذن التسليم أو الفاتورة المصورة: رقمها وتاريخها وإجماليها، وسعر كل صنف
ALTER TABLE "WaGroupMessage" ADD COLUMN "docNo" TEXT, ADD COLUMN "docDate" TEXT, ADD COLUMN "docTotal" DOUBLE PRECISION;
ALTER TABLE "WaMovement" ADD COLUMN "rawPrice" DOUBLE PRECISION, ADD COLUMN "price" DOUBLE PRECISION;
