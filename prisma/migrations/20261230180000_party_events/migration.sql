-- إشعارات حركة الحسابات للمالك — docs/superpowers/specs/2026-12-30-account-notifications-design.md
CREATE TABLE "PartyEvent" (
  "id"          SERIAL PRIMARY KEY,
  "txid"        TEXT NOT NULL,
  "before"      JSONB,
  "after"       JSONB,
  "at"          TIMESTAMP(3) NOT NULL,
  "processedAt" TIMESTAMP(3)
);
CREATE INDEX "PartyEvent_processedAt_idx" ON "PartyEvent"("processedAt");

CREATE FUNCTION party_event_row(t "Transaction") RETURNS jsonb AS $$
  SELECT jsonb_build_object(
    'type', t."type", 'date', to_char(t."date", 'YYYY-MM-DD'), 'partyId', t."partyId",
    'createdById', t."createdById", 'debit', t."debit", 'credit', t."credit");
$$ LANGUAGE sql STABLE;

CREATE FUNCTION party_event_log() RETURNS trigger AS $$
DECLARE
  b jsonb; a jsonb;
BEGIN
  IF TG_OP <> 'INSERT' AND OLD."partyId" IS NOT NULL AND (OLD."debit" <> 0 OR OLD."credit" <> 0) THEN
    b := party_event_row(OLD);
  END IF;
  IF TG_OP <> 'DELETE' AND NEW."partyId" IS NOT NULL AND (NEW."debit" <> 0 OR NEW."credit" <> 0) THEN
    a := party_event_row(NEW);
  END IF;
  IF b IS DISTINCT FROM a THEN
    INSERT INTO "PartyEvent" ("txid", "before", "after", "at")
    VALUES (txid_current()::text, b, a, clock_timestamp() AT TIME ZONE 'UTC');
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- الإشعار لا يوقف حركة مالية أبداً
  RAISE WARNING 'party_event_log: %', SQLERRM;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER party_event_log
  AFTER INSERT OR UPDATE OR DELETE ON "Transaction"
  FOR EACH ROW EXECUTE FUNCTION party_event_log();
