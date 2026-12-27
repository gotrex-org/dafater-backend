-- تقفيل الخزنة — docs/superpowers/specs/2026-12-27-treasury-closing-design.md
ALTER TABLE "User" ADD COLUMN "closeTreasuryIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "TreasuryClosing" (
  "id"         SERIAL PRIMARY KEY,
  "uid"        TEXT NOT NULL,
  "treasuryId" INTEGER NOT NULL,
  "userId"     INTEGER,
  "prevId"     INTEGER NOT NULL DEFAULT 0,
  "system"     DOUBLE PRECISION NOT NULL,
  "actual"     DOUBLE PRECISION NOT NULL,
  "oldChanges" INTEGER NOT NULL DEFAULT 0,
  "note"       TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TreasuryClosing_treasuryId_fkey" FOREIGN KEY ("treasuryId") REFERENCES "TreasuryAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TreasuryClosing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TreasuryClosing_uid_key" ON "TreasuryClosing"("uid");
-- ضغطتان في نفس اللحظة: الثانية تُرفض
CREATE UNIQUE INDEX "TreasuryClosing_treasuryId_prevId_key" ON "TreasuryClosing"("treasuryId", "prevId");

-- groupId وactor يكتبهما PushDispatcher. closedFor = الخزن التي دخل الحدث في تقفيلها.
ALTER TABLE "TreasuryEvent"
  ADD COLUMN "groupId" INTEGER,
  ADD COLUMN "actor" TEXT,
  ADD COLUMN "closedFor" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];

-- createdAt: هل الحركة كانت موجودة وقت آخر تقفيل؟
CREATE OR REPLACE FUNCTION treasury_event_row(t "Transaction") RETURNS jsonb AS $$
  SELECT jsonb_build_object(
    'type', t."type", 'date', to_char(t."date", 'YYYY-MM-DD'),
    'createdAt', to_char(t."createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'partyId', t."partyId", 'categoryId', t."categoryId", 'createdById', t."createdById",
    'treasuryId', t."treasuryId", 'treasuryId2', t."treasuryId2",
    'cashIn', t."cashIn", 'cashOut', t."cashOut", 'cashIn2', t."cashIn2", 'cashOut2', t."cashOut2");
$$ LANGUAGE sql STABLE;
