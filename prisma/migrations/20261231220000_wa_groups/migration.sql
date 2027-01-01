-- CreateEnum
CREATE TYPE "WaRecordType" AS ENUM ('MANIFEST', 'PURCHASE', 'ADJUSTMENT', 'NONE');

-- CreateEnum
CREATE TYPE "WaGroupStatus" AS ENUM ('SEARCHING', 'FOUND', 'NOT_FOUND', 'NOT_GROUP');

-- CreateEnum
CREATE TYPE "WaReadStatus" AS ENUM ('PENDING', 'READ', 'UNCLEAR', 'FAILED');

-- CreateEnum
CREATE TYPE "WaDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "WaRuleKind" AS ENUM ('ITEM', 'UNIT', 'EXAMPLE', 'NOTE');

-- CreateTable
CREATE TABLE "WaLink" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "linked" BOOLEAN NOT NULL DEFAULT false,
    "phone" TEXT,
    "lastSyncAt" TIMESTAMP(3),
    "nextSyncAt" TIMESTAMP(3),
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WaLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaGroup" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "WaGroupStatus" NOT NULL DEFAULT 'SEARCHING',
    "similar" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "readAt" TIMESTAMP(3),
    "warehouseId" INTEGER,
    "instructions" TEXT NOT NULL DEFAULT '',
    "recordIn" "WaRecordType" NOT NULL DEFAULT 'PURCHASE',
    "recordOut" "WaRecordType" NOT NULL DEFAULT 'MANIFEST',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WaGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaGroupMessage" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "groupId" INTEGER NOT NULL,
    "waId" TEXT NOT NULL,
    "senderName" TEXT,
    "fromMe" BOOLEAN NOT NULL DEFAULT false,
    "type" TEXT NOT NULL,
    "text" TEXT,
    "typed" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL,
    "edited" BOOLEAN NOT NULL DEFAULT false,
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "readStatus" "WaReadStatus" NOT NULL DEFAULT 'PENDING',
    "goods" BOOLEAN NOT NULL DEFAULT false,
    "question" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "corrected" BOOLEAN NOT NULL DEFAULT false,
    "mediaMime" TEXT,
    "mediaName" TEXT,
    "mediaError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WaGroupMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaGroupFile" (
    "messageId" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,

    CONSTRAINT "WaGroupFile_pkey" PRIMARY KEY ("messageId")
);

-- CreateTable
CREATE TABLE "WaMovement" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "messageId" INTEGER NOT NULL,
    "direction" "WaDirection" NOT NULL,
    "rawItem" TEXT NOT NULL,
    "rawQty" DOUBLE PRECISION NOT NULL,
    "rawUnit" TEXT,
    "guessId" INTEGER,
    "productId" INTEGER,
    "item" TEXT NOT NULL,
    "qty" DOUBLE PRECISION NOT NULL,
    "unit" TEXT,
    "vehicleNo" TEXT,
    "partyName" TEXT,
    "recordType" "WaRecordType",
    "recordUid" TEXT,
    "recordedAt" TIMESTAMP(3),

    CONSTRAINT "WaMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaRule" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "groupId" INTEGER NOT NULL,
    "kind" "WaRuleKind" NOT NULL,
    "text" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WaRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaDigest" (
    "id" SERIAL NOT NULL,
    "groupId" INTEGER NOT NULL,
    "day" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WaDigest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WaGroup_uid_key" ON "WaGroup"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "WaGroup_name_key" ON "WaGroup"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WaGroupMessage_uid_key" ON "WaGroupMessage"("uid");

-- CreateIndex
CREATE INDEX "WaGroupMessage_groupId_sentAt_idx" ON "WaGroupMessage"("groupId", "sentAt");

-- CreateIndex
CREATE INDEX "WaGroupMessage_groupId_readStatus_idx" ON "WaGroupMessage"("groupId", "readStatus");

-- CreateIndex
CREATE UNIQUE INDEX "WaGroupMessage_groupId_waId_key" ON "WaGroupMessage"("groupId", "waId");

-- CreateIndex
CREATE UNIQUE INDEX "WaMovement_uid_key" ON "WaMovement"("uid");

-- CreateIndex
CREATE INDEX "WaMovement_messageId_idx" ON "WaMovement"("messageId");

-- CreateIndex
CREATE INDEX "WaMovement_productId_idx" ON "WaMovement"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "WaRule_uid_key" ON "WaRule"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "WaRule_groupId_key_key" ON "WaRule"("groupId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "WaDigest_groupId_day_key" ON "WaDigest"("groupId", "day");

-- AddForeignKey
ALTER TABLE "WaGroup" ADD CONSTRAINT "WaGroup_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaGroupMessage" ADD CONSTRAINT "WaGroupMessage_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "WaGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaGroupFile" ADD CONSTRAINT "WaGroupFile_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "WaGroupMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaMovement" ADD CONSTRAINT "WaMovement_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "WaGroupMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaMovement" ADD CONSTRAINT "WaMovement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaRule" ADD CONSTRAINT "WaRule_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "WaGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaDigest" ADD CONSTRAINT "WaDigest_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "WaGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

