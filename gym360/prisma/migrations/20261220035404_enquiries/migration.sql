-- CreateEnum
CREATE TYPE "EnquirySource" AS ENUM ('WALK_IN', 'PHONE', 'WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'REFERRAL', 'OTHER');

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'FOLLOW_UP', 'JOINED', 'NOT_INTERESTED');

-- CreateEnum
CREATE TYPE "FollowUpChannel" AS ENUM ('CALL', 'WHATSAPP', 'VISIT', 'SMS', 'OTHER');

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" TEXT NOT NULL,
    "enquiryCode" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "gender" "Gender",
    "age" INTEGER,
    "isMinor" BOOLEAN NOT NULL DEFAULT false,
    "guardianName" TEXT,
    "interestedIn" TEXT,
    "planInterest" TEXT,
    "source" "EnquirySource" NOT NULL DEFAULT 'WALK_IN',
    "referredBy" TEXT,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "nextFollowUpOn" DATE,
    "notes" TEXT,
    "closedReason" TEXT,
    "memberId" TEXT,
    "createdById" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnquiryFollowUp" (
    "id" TEXT NOT NULL,
    "enquiryId" TEXT NOT NULL,
    "channel" "FollowUpChannel" NOT NULL,
    "outcome" TEXT NOT NULL,
    "nextFollowUpOn" DATE,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnquiryFollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_enquiryCode_key" ON "Enquiry"("enquiryCode");

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_memberId_key" ON "Enquiry"("memberId");

-- CreateIndex
CREATE INDEX "Enquiry_mobile_idx" ON "Enquiry"("mobile");

-- CreateIndex
CREATE INDEX "Enquiry_status_nextFollowUpOn_idx" ON "Enquiry"("status", "nextFollowUpOn");

-- CreateIndex
CREATE INDEX "EnquiryFollowUp_enquiryId_createdAt_idx" ON "EnquiryFollowUp"("enquiryId", "createdAt");

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnquiryFollowUp" ADD CONSTRAINT "EnquiryFollowUp_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "Enquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
