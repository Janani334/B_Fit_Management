-- CreateTable
CREATE TABLE "MemberLeave" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "leaveDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberLeave_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MemberLeave_leaveDate_idx" ON "MemberLeave"("leaveDate");

-- CreateIndex
CREATE UNIQUE INDEX "MemberLeave_memberId_leaveDate_key" ON "MemberLeave"("memberId", "leaveDate");
