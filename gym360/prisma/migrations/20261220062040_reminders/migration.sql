-- CreateEnum
CREATE TYPE "ReminderKind" AS ENUM ('EXPIRING', 'EXPIRED', 'PAYMENT_DUE', 'BIRTHDAY', 'ABSENT', 'ENQUIRY_FOLLOWUP');

-- CreateEnum
CREATE TYPE "ReminderChannel" AS ENUM ('WHATSAPP', 'SMS');

-- CreateTable
CREATE TABLE "ReminderLog" (
    "id" TEXT NOT NULL,
    "kind" "ReminderKind" NOT NULL,
    "channel" "ReminderChannel" NOT NULL,
    "memberId" TEXT,
    "enquiryId" TEXT,
    "toMobile" TEXT NOT NULL,
    "toName" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "sentOn" DATE NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,

    CONSTRAINT "ReminderLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReminderLog_sentOn_kind_idx" ON "ReminderLog"("sentOn", "kind");

-- CreateIndex
CREATE INDEX "ReminderLog_memberId_idx" ON "ReminderLog"("memberId");

-- CreateIndex
CREATE INDEX "ReminderLog_enquiryId_idx" ON "ReminderLog"("enquiryId");
