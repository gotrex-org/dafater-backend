-- صلاحية واتساب (الوارد والجروبات) لمازن عامر، بطلب المالك 2027-01-01.
-- تُمنح مرة واحدة، والمالك يقدر يلغيها من الإعدادات. لو الاسم مكرر لا تُمنح لأحد.
UPDATE "User"
SET "views" = array_append("views", 'whatsapp')
WHERE "role" = 'STAFF'
  AND btrim(regexp_replace("name", '\s+', ' ', 'g')) = 'مازن عامر'
  AND NOT ('whatsapp' = ANY("views"))
  AND (SELECT count(*) FROM "User" WHERE "role" = 'STAFF' AND btrim(regexp_replace("name", '\s+', ' ', 'g')) = 'مازن عامر') = 1;
