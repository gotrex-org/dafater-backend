-- ترتيب «حساب الخزنة» في الإدخال اليومي لكل مستخدم: الأحدث استخداماً أولاً.
ALTER TABLE "User" ADD COLUMN "recentTreasuryIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- البداية من الحركات المسجلة لكل مستخدم
UPDATE "User" u SET "recentTreasuryIds" = r.list FROM (
  SELECT s."createdById", array_agg(s."uid" ORDER BY s.last DESC) AS list FROM (
    SELECT t."createdById", a."uid", max(t."id") AS last
    FROM "Transaction" t JOIN "TreasuryAccount" a ON a."id" = t."treasuryId"
    WHERE t."createdById" IS NOT NULL GROUP BY t."createdById", a."uid"
  ) s GROUP BY s."createdById"
) r WHERE r."createdById" = u."id";
