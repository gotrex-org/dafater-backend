-- الخزنة ما ينفعش رصيدها يبقى بالسالب بسبب أي حركة (صرف، تحويل، تعديل مبلغ أو تاريخ، حذف إيداع).
-- الفحص هنا في قاعدة البيانات عشان يغطي كل الشاشات اللي بتكتب حركات خزنة.
--
-- 1) تريجر لكل صف بيسجّل أثر التغيير على كل خزنة في جدول مؤقت (خزنة، تاريخ، فرق المبلغ).
-- 2) تريجر مؤجَّل لحد الـ commit بيحسب رصيد آخر اليوم لكل يوم من أول تاريخ اتأثر لحد آخر حركة.
--    بيرفض لو فيه يوم رصيده بقى بالسالب والتغيير ده هو اللي نزّله في اليوم ده.
--    كده الحذف وإعادة البناء في نفس العملية (الفرق صفر) ما بيترفضش، والسالب القديم
--    اللي مالوش علاقة بالتعديل ما بيمنعش تعديلات تانية.
-- 3) Prisma في الـ interactive $transaction بيبلع خطأ الـ commit (بيرجّع نجاح والتغيير متلغي)،
--    فـ PrismaService بينادي treasury_cash_assert() في آخر كل $transaction قبل الـ commit،
--    والتريجر المؤجَّل بيفضل للكتابات اللي بره $transaction.

CREATE OR REPLACE FUNCTION treasury_cash_log() RETURNS trigger AS $$
BEGIN
  IF to_regclass('pg_temp._treasury_cash_log') IS NULL THEN
    CREATE TEMP TABLE _treasury_cash_log (t integer, d timestamp(3), amt double precision) ON COMMIT DELETE ROWS;
  END IF;
  IF TG_OP <> 'INSERT' THEN
    IF OLD."treasuryId" IS NOT NULL AND (OLD."cashIn" <> 0 OR OLD."cashOut" <> 0) THEN
      INSERT INTO _treasury_cash_log VALUES (OLD."treasuryId", OLD."date", -(OLD."cashIn" - OLD."cashOut"));
    END IF;
    IF OLD."treasuryId2" IS NOT NULL AND (OLD."cashIn2" <> 0 OR OLD."cashOut2" <> 0) THEN
      INSERT INTO _treasury_cash_log VALUES (OLD."treasuryId2", OLD."date", -(OLD."cashIn2" - OLD."cashOut2"));
    END IF;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    IF NEW."treasuryId" IS NOT NULL AND (NEW."cashIn" <> 0 OR NEW."cashOut" <> 0) THEN
      INSERT INTO _treasury_cash_log VALUES (NEW."treasuryId", NEW."date", NEW."cashIn" - NEW."cashOut");
    END IF;
    IF NEW."treasuryId2" IS NOT NULL AND (NEW."cashIn2" <> 0 OR NEW."cashOut2" <> 0) THEN
      INSERT INTO _treasury_cash_log VALUES (NEW."treasuryId2", NEW."date", NEW."cashIn2" - NEW."cashOut2");
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION treasury_cash_assert() RETURNS void AS $$
DECLARE
  r record;
BEGIN
  IF to_regclass('pg_temp._treasury_cash_log') IS NULL THEN RETURN; END IF;
  -- أول نداء بيفحص كل حاجة ويفضّي الجدول، فالنداءات اللي بعده بترجع على طول.
  IF NOT EXISTS (SELECT 1 FROM _treasury_cash_log) THEN RETURN; END IF;

  -- حركتين في نفس الوقت على نفس الخزنة: التانية تستنى الأولى وتشوف رصيدها بعدها.
  PERFORM pg_advisory_xact_lock(7312, s.t) FROM (SELECT DISTINCT t FROM _treasury_cash_log ORDER BY t) s;

  WITH lg AS (
    SELECT t, d, sum(amt) AS amt FROM _treasury_cash_log GROUP BY t, d HAVING abs(sum(amt)) > 0.0001
  ), fr AS (
    SELECT t, min(d) AS f FROM lg GROUP BY t
  ), mv AS (
    SELECT x."treasuryId" AS t, x."date" AS d, x."cashIn" - x."cashOut" AS amt
      FROM "Transaction" x WHERE x."treasuryId" IN (SELECT t FROM fr)
    UNION ALL
    SELECT x."treasuryId2", x."date", x."cashIn2" - x."cashOut2"
      FROM "Transaction" x WHERE x."treasuryId2" IN (SELECT t FROM fr)
  ), daily AS (
    SELECT t, d, sum(m) AS m, sum(l) AS l FROM (
      SELECT t, d, amt AS m, 0::double precision AS l FROM mv
      UNION ALL
      SELECT t, d, 0, amt FROM lg
    ) u GROUP BY t, d
  ), run AS (
    SELECT t, d, sum(m) OVER w AS cm, sum(l) OVER w AS cl
      FROM daily WINDOW w AS (PARTITION BY t ORDER BY d)
  )
  SELECT a.name, a.currency, run.d, a.opening + run.cm AS bal INTO r
    FROM run JOIN fr USING (t) JOIN "TreasuryAccount" a ON a.id = run.t
   WHERE run.d >= fr.f AND a.opening + run.cm < -0.005 AND run.cl < -0.005
   ORDER BY run.d LIMIT 1;

  DELETE FROM _treasury_cash_log;

  IF r IS NOT NULL THEN
    -- الصيغة دي بيقراها HttpExceptionFilter ويحوّلها لرسالة عربي.
    RAISE EXCEPTION 'TREASURY_SHORT|%|%|%|%', r.name, to_char(r.d, 'YYYY-MM-DD'), round(r.bal::numeric, 2), r.currency;
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION treasury_cash_check() RETURNS trigger AS $$
BEGIN
  PERFORM treasury_cash_assert();
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER treasury_cash_log_ins_del
  AFTER INSERT OR DELETE ON "Transaction"
  FOR EACH ROW EXECUTE FUNCTION treasury_cash_log();

CREATE TRIGGER treasury_cash_log_upd
  AFTER UPDATE OF "treasuryId", "treasuryId2", "cashIn", "cashOut", "cashIn2", "cashOut2", "date" ON "Transaction"
  FOR EACH ROW EXECUTE FUNCTION treasury_cash_log();

CREATE CONSTRAINT TRIGGER treasury_cash_check
  AFTER INSERT OR UPDATE OR DELETE ON "Transaction"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION treasury_cash_check();
