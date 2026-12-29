-- إشعارات الخزنة على الموبايل — docs/superpowers/specs/2026-12-27-treasury-push-design.md
ALTER TABLE "User" ADD COLUMN "notifyTreasuryIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "PushSubscription" (
  "id"        SERIAL PRIMARY KEY,
  "userId"    INTEGER NOT NULL,
  "endpoint"  TEXT NOT NULL,
  "p256dh"    TEXT NOT NULL,
  "auth"      TEXT NOT NULL,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");

CREATE TABLE "PushKey" (
  "id"         INTEGER PRIMARY KEY DEFAULT 1,
  "publicKey"  TEXT NOT NULL,
  "privateKey" TEXT NOT NULL
);

CREATE TABLE "TreasuryEvent" (
  "id"          SERIAL PRIMARY KEY,
  "txid"        TEXT NOT NULL,
  "before"      JSONB,
  "after"       JSONB,
  "at"          TIMESTAMP(3) NOT NULL,
  "processedAt" TIMESTAMP(3)
);
CREATE INDEX "TreasuryEvent_processedAt_idx" ON "TreasuryEvent"("processedAt");

CREATE FUNCTION treasury_event_row(t "Transaction") RETURNS jsonb AS $$
  SELECT jsonb_build_object(
    'type', t."type", 'date', to_char(t."date", 'YYYY-MM-DD'),
    'partyId', t."partyId", 'categoryId', t."categoryId", 'createdById', t."createdById",
    'treasuryId', t."treasuryId", 'treasuryId2', t."treasuryId2",
    'cashIn', t."cashIn", 'cashOut', t."cashOut", 'cashIn2', t."cashIn2", 'cashOut2', t."cashOut2");
$$ LANGUAGE sql STABLE;

CREATE FUNCTION treasury_event_log() RETURNS trigger AS $$
DECLARE
  b jsonb; a jsonb; ids integer[] := ARRAY[]::integer[];
BEGIN
  IF TG_OP <> 'INSERT' AND (OLD."cashIn" <> 0 OR OLD."cashOut" <> 0 OR OLD."cashIn2" <> 0 OR OLD."cashOut2" <> 0) THEN
    b := treasury_event_row(OLD);
    ids := ids || ARRAY[OLD."treasuryId", OLD."treasuryId2"];
  END IF;
  IF TG_OP <> 'DELETE' AND (NEW."cashIn" <> 0 OR NEW."cashOut" <> 0 OR NEW."cashIn2" <> 0 OR NEW."cashOut2" <> 0) THEN
    a := treasury_event_row(NEW);
    ids := ids || ARRAY[NEW."treasuryId", NEW."treasuryId2"];
  END IF;
  IF b IS NOT DISTINCT FROM a THEN RETURN NULL; END IF;

  IF EXISTS (
    SELECT 1 FROM "TreasuryAccount" t JOIN "User" u ON t."uid" = ANY(u."notifyTreasuryIds")
     WHERE t."id" = ANY(ids)
  ) THEN
    INSERT INTO "TreasuryEvent" ("txid", "before", "after", "at")
    VALUES (txid_current()::text, b, a, clock_timestamp() AT TIME ZONE 'UTC');
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- الإشعار لا يوقف حركة مالية أبداً
  RAISE WARNING 'treasury_event_log: %', SQLERRM;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER treasury_event_log
  AFTER INSERT OR UPDATE OR DELETE ON "Transaction"
  FOR EACH ROW EXECUTE FUNCTION treasury_event_log();
