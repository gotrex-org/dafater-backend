-- وارد واتساب: الأقسام والمرسلون المسموح لهم والرسائل وملفاتها. جداول جديدة فقط
-- CreateEnum
CREATE TYPE "WhatsAppStatus" AS ENUM ('NEW', 'REVIEWED', 'IGNORED');

-- CreateEnum
CREATE TYPE "WhatsAppMediaStatus" AS ENUM ('NONE', 'HELD', 'PENDING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "WhatsAppSender" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "phone" TEXT,
    "waUserId" TEXT,
    "name" TEXT NOT NULL,
    "warehouseId" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppSender_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppSection" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instructions" TEXT NOT NULL DEFAULT '',
    "partyId" INTEGER,
    "warehouseId" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppMessage" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "waMessageId" TEXT NOT NULL,
    "phone" TEXT,
    "waUserId" TEXT,
    "profileName" TEXT,
    "senderId" INTEGER,
    "allowed" BOOLEAN NOT NULL,
    "sectionId" INTEGER,
    "type" TEXT NOT NULL,
    "text" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL,
    "replyToWaId" TEXT,
    "payload" JSONB NOT NULL,
    "status" "WhatsAppStatus" NOT NULL DEFAULT 'NEW',
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "mediaStatus" "WhatsAppMediaStatus" NOT NULL DEFAULT 'NONE',
    "mediaId" TEXT,
    "mediaMime" TEXT,
    "mediaName" TEXT,
    "mediaAttempts" INTEGER NOT NULL DEFAULT 0,
    "mediaNextAt" TIMESTAMP(3),
    "mediaError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppFile" (
    "messageId" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppFile_pkey" PRIMARY KEY ("messageId")
);

-- CreateTable
CREATE TABLE "_WhatsAppSectionToWhatsAppSender" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppSender_uid_key" ON "WhatsAppSender"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppSender_phone_key" ON "WhatsAppSender"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppSender_waUserId_key" ON "WhatsAppSender"("waUserId");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppSection_uid_key" ON "WhatsAppSection"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppSection_name_key" ON "WhatsAppSection"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppMessage_uid_key" ON "WhatsAppMessage"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppMessage_waMessageId_key" ON "WhatsAppMessage"("waMessageId");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_allowed_sentAt_id_idx" ON "WhatsAppMessage"("allowed", "sentAt", "id");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_allowed_status_sectionId_idx" ON "WhatsAppMessage"("allowed", "status", "sectionId");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_sectionId_sentAt_idx" ON "WhatsAppMessage"("sectionId", "sentAt");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_mediaStatus_mediaNextAt_idx" ON "WhatsAppMessage"("mediaStatus", "mediaNextAt");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_replyToWaId_idx" ON "WhatsAppMessage"("replyToWaId");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_phone_idx" ON "WhatsAppMessage"("phone");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_waUserId_idx" ON "WhatsAppMessage"("waUserId");

-- CreateIndex
CREATE UNIQUE INDEX "_WhatsAppSectionToWhatsAppSender_AB_unique" ON "_WhatsAppSectionToWhatsAppSender"("A", "B");

-- CreateIndex
CREATE INDEX "_WhatsAppSectionToWhatsAppSender_B_index" ON "_WhatsAppSectionToWhatsAppSender"("B");

-- AddForeignKey
ALTER TABLE "WhatsAppSender" ADD CONSTRAINT "WhatsAppSender_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppSection" ADD CONSTRAINT "WhatsAppSection_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppSection" ADD CONSTRAINT "WhatsAppSection_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppMessage" ADD CONSTRAINT "WhatsAppMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "WhatsAppSender"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppMessage" ADD CONSTRAINT "WhatsAppMessage_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "WhatsAppSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppMessage" ADD CONSTRAINT "WhatsAppMessage_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppFile" ADD CONSTRAINT "WhatsAppFile_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "WhatsAppMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_WhatsAppSectionToWhatsAppSender" ADD CONSTRAINT "_WhatsAppSectionToWhatsAppSender_A_fkey" FOREIGN KEY ("A") REFERENCES "WhatsAppSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_WhatsAppSectionToWhatsAppSender" ADD CONSTRAINT "_WhatsAppSectionToWhatsAppSender_B_fkey" FOREIGN KEY ("B") REFERENCES "WhatsAppSender"("id") ON DELETE CASCADE ON UPDATE CASCADE;

