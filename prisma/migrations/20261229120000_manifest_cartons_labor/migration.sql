-- حساب «رصيد الكراتين» (الشفتنة)، وتحميل وشفتنة العربية من كشفها.
ALTER TYPE "PartyRole" ADD VALUE IF NOT EXISTS 'CARTONS';

ALTER TABLE "Manifest" ADD COLUMN "loadingAmount" DOUBLE PRECISION;
ALTER TABLE "Manifest" ADD COLUMN "shiftMode" TEXT;
ALTER TABLE "Manifest" ADD COLUMN "shiftCartons" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Manifest" ADD COLUMN "shiftPrice" DOUBLE PRECISION;
ALTER TABLE "Manifest" ADD COLUMN "shiftLabor" DOUBLE PRECISION;

ALTER TABLE "Transaction" ADD COLUMN "manifestAuto" TEXT;
CREATE UNIQUE INDEX "Transaction_manifestId_manifestAuto_key" ON "Transaction"("manifestId", "manifestAuto");

-- حساب «مصروفات التحميل» بقى رصيد العمالة كلها (تحميل وشفتنة).
UPDATE "Party" SET "name" = 'العمالة' WHERE "role" = 'LOADING' AND "name" = 'مصروفات التحميل';
UPDATE "Transaction" SET "type" = 'سداد عمالة' WHERE "type" = 'سداد تحميل';
