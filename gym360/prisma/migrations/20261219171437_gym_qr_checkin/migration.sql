-- AlterEnum
ALTER TYPE "AttendanceMethod" ADD VALUE 'MEMBER_PHONE';

-- CreateTable
CREATE TABLE "app_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "member_devices" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "primaryMobile" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "member_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "member_devices_tokenHash_key" ON "member_devices"("tokenHash");

-- CreateIndex
CREATE INDEX "member_devices_primaryMobile_idx" ON "member_devices"("primaryMobile");
