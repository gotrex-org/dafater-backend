-- تصفية الشحن بمبلغ نقدي لكل عربية زي الأصناف (موافقة وترحيل)، بدل نسبة من الربح.
ALTER TABLE "Partner" ADD COLUMN "shippingEnabled" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Partner" SET "shippingEnabled" = true WHERE "shippingPercent" > 0;
ALTER TABLE "Partner" DROP COLUMN "shippingPercent";

ALTER TABLE "PartnerManifest" ADD COLUMN "amount" DOUBLE PRECISION;
ALTER TABLE "PartnerManifest" ADD COLUMN "approved" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PartnerManifest" ADD COLUMN "postingId" INTEGER;
ALTER TABLE "PartnerManifest" ADD COLUMN "postedAmount" DOUBLE PRECISION;
CREATE INDEX "PartnerManifest_postingId_idx" ON "PartnerManifest"("postingId");
ALTER TABLE "PartnerManifest" ADD CONSTRAINT "PartnerManifest_postingId_fkey" FOREIGN KEY ("postingId") REFERENCES "PartnerPosting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- العربيات اللي اتختارت بالنسبة ما لهاش مبلغ لسه: تفضل محددة ومستنية كتابة المبلغ، وسطورها
-- القديمة (نصيب بالنسبة) بتتشال من الحساب مع أول فتح للتصفية.
