-- ترتيب «الجهة» و«البند» في صرف وتوريد النقدية لكل مستخدم: الأحدث استخداماً أولاً.
ALTER TABLE "User"
  ADD COLUMN "recentCashTargets" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "recentCategoryIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- البداية من الحركات المسجلة لكل مستخدم
UPDATE "User" u SET "recentCashTargets" = r.list FROM (
  SELECT s."createdById", array_agg(s.target ORDER BY s.last DESC) AS list FROM (
    SELECT m."createdById", m.target, max(m."id") AS last FROM (
      SELECT t."id", t."createdById", CASE
        WHEN t."type" IN ('صرف نقدية لعميل', 'توريد نقدية لعميل') THEN 'client'
        WHEN t."type" IN ('صرف نقدية لمورد', 'توريد نقدية لمورد') THEN 'supplier'
        WHEN t."type" = 'مصروف مخزن' THEN 'warehouse'
        WHEN t."type" = 'مصروف' AND t."treasuryId" IS NOT NULL THEN 'external'
        WHEN t."type" = 'مصروف شحن' AND t."treasuryId" IS NOT NULL THEN 'shipping'
        WHEN t."type" = 'سداد عمالة' THEN 'loading'
        WHEN t."type" = 'رصيد كراتين' AND t."treasuryId" IS NOT NULL THEN 'cartons'
        WHEN t."type" = 'مصروف بضاعة' THEN 'goods'
        WHEN t."type" IN ('عهدة', 'رد عهدة', 'تسوية عهدة لعميل', 'تسوية عهدة (مصروف)') THEN 'custody'
        WHEN t."type" = 'تسوية' THEN 'account'
        WHEN t."type" = 'تسوية نقدية' THEN 'settlement'
      END AS target
      FROM "Transaction" t WHERE t."createdById" IS NOT NULL
    ) m WHERE m.target IS NOT NULL GROUP BY m."createdById", m.target
  ) s GROUP BY s."createdById"
) r WHERE r."createdById" = u."id";

UPDATE "User" u SET "recentCategoryIds" = r.list FROM (
  SELECT s."createdById", array_agg(s."uid" ORDER BY s.last DESC) AS list FROM (
    SELECT t."createdById", c."uid", max(t."id") AS last
    FROM "Transaction" t JOIN "ExpenseCategory" c ON c."id" = t."categoryId"
    WHERE t."createdById" IS NOT NULL GROUP BY t."createdById", c."uid"
  ) s GROUP BY s."createdById"
) r WHERE r."createdById" = u."id";
