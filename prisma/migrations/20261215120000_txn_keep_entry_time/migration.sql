-- حركات الخزنة مترتبة بوقت الإدخال (createdAt). تعديل فاتورة/بيع خارجي/مرتجع/تصفية بيمسح
-- حركاتها ويبنيها من جديد، فكانت بتطلع أول سطر بوقت التعديل. هنا الحركة الجديدة بتاخد وقت
-- إدخال الحركة القديمة اللي بتحل محلها في نفس العملية: نفس النوع والخزنة والطرف والمستند.
-- المبلغ والتاريخ مش داخلين في المطابقة (تعديل المبلغ = نفس الحركة). حركة جديدة مالهاش
-- قديمة تقابلها (مثلاً دفع لأول مرة في التعديل) بتاخد وقت التعديل عادي.

CREATE OR REPLACE FUNCTION txn_entry_key(t "Transaction") RETURNS text AS $$
  SELECT format('%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s',
    t."type", t."treasuryId", t."treasuryId2", t."partyId", t."invoiceId", t."dealId", t."returnId",
    t."discountId", t."partnerItemId", t."partnerCapitalId", t."partnerPaymentId", t."partnerVehicleId",
    t."partnerTruckId", t."partnerTruckSaleId");
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION txn_entry_remember() RETURNS trigger AS $$
BEGIN
  IF to_regclass('pg_temp._txn_entry_times') IS NULL THEN
    CREATE TEMP TABLE _txn_entry_times (k text, created timestamp(3), used boolean NOT NULL DEFAULT false) ON COMMIT DELETE ROWS;
  END IF;
  INSERT INTO _txn_entry_times (k, created) VALUES (txn_entry_key(OLD), OLD."createdAt");
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION txn_entry_restore() RETURNS trigger AS $$
DECLARE
  c timestamp(3);
BEGIN
  IF to_regclass('pg_temp._txn_entry_times') IS NULL THEN RETURN NEW; END IF;
  UPDATE _txn_entry_times SET used = true
   WHERE ctid = (SELECT ctid FROM _txn_entry_times WHERE k = txn_entry_key(NEW) AND NOT used ORDER BY created LIMIT 1)
  RETURNING created INTO c;
  IF c IS NOT NULL THEN NEW."createdAt" := c; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER txn_entry_remember BEFORE DELETE ON "Transaction"
  FOR EACH ROW EXECUTE FUNCTION txn_entry_remember();

CREATE TRIGGER txn_entry_restore BEFORE INSERT ON "Transaction"
  FOR EACH ROW EXECUTE FUNCTION txn_entry_restore();
