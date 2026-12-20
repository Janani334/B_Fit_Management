-- CreateEnum
CREATE TYPE "EquipmentType" AS ENUM ('CARDIO', 'STRENGTH_MACHINE', 'FREE_WEIGHTS', 'ACCESSORY', 'OTHER');

-- CreateEnum
CREATE TYPE "EquipmentCondition" AS ENUM ('GOOD', 'NEEDS_SERVICE', 'UNDER_REPAIR', 'OUT_OF_ORDER', 'RETIRED');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('SERVICE', 'REPAIR', 'INSPECTION');

-- CreateTable
CREATE TABLE "Equipment" (
    "id" TEXT NOT NULL,
    "equipmentCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "EquipmentType" NOT NULL,
    "brand" TEXT,
    "modelName" TEXT,
    "serialNo" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "location" TEXT,
    "purchasedOn" DATE,
    "purchasePricePaise" INTEGER,
    "warrantyUntil" DATE,
    "condition" "EquipmentCondition" NOT NULL DEFAULT 'GOOD',
    "serviceEveryDays" INTEGER,
    "nextServiceOn" DATE,
    "notes" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentService" (
    "id" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "type" "ServiceType" NOT NULL,
    "servicedOn" DATE NOT NULL,
    "description" TEXT NOT NULL,
    "costPaise" INTEGER,
    "vendor" TEXT,
    "nextServiceOn" DATE,
    "expenseId" TEXT,
    "createdById" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_equipmentCode_key" ON "Equipment"("equipmentCode");

-- CreateIndex
CREATE INDEX "Equipment_condition_idx" ON "Equipment"("condition");

-- CreateIndex
CREATE INDEX "Equipment_nextServiceOn_idx" ON "Equipment"("nextServiceOn");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentService_expenseId_key" ON "EquipmentService"("expenseId");

-- CreateIndex
CREATE INDEX "EquipmentService_equipmentId_servicedOn_idx" ON "EquipmentService"("equipmentId", "servicedOn");

-- AddForeignKey
ALTER TABLE "EquipmentService" ADD CONSTRAINT "EquipmentService_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentService" ADD CONSTRAINT "EquipmentService_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;
