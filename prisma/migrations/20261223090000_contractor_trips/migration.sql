-- نوالين داخلية: مقاول نقل بحساب جاري، ونقلات العربيات بناولونها.
ALTER TYPE "PartyRole" ADD VALUE 'CONTRACTOR';

CREATE TABLE "ContractorTrip" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "partyId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,
    "cartons" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "amount" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContractorTrip_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ContractorTrip_uid_key" ON "ContractorTrip"("uid");
CREATE INDEX "ContractorTrip_partyId_idx" ON "ContractorTrip"("partyId");
ALTER TABLE "ContractorTrip" ADD CONSTRAINT "ContractorTrip_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD COLUMN "contractorTripId" INTEGER;
CREATE UNIQUE INDEX "Transaction_contractorTripId_key" ON "Transaction"("contractorTripId");
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_contractorTripId_fkey" FOREIGN KEY ("contractorTripId") REFERENCES "ContractorTrip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
