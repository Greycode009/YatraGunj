-- Phase 10: online payments (eSewa/Khalti), commission per ride, rider wallet + ledger.
-- CreateEnum
CREATE TYPE "PaymentPurpose" AS ENUM ('RIDE_FARE', 'RIDER_DUES');

-- CreateEnum
CREATE TYPE "WalletEntryType" AS ENUM ('COMMISSION', 'ONLINE_FARE', 'DUES_PAYMENT', 'SETTLEMENT', 'PAYOUT', 'ADJUSTMENT');

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_rideId_fkey";

-- DropIndex
DROP INDEX "payments_rideId_key";

-- AlterTable
ALTER TABLE "fare_rules" ADD COLUMN     "commissionPercent" INTEGER NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "payerId" UUID NOT NULL,
ADD COLUMN     "purpose" "PaymentPurpose" NOT NULL DEFAULT 'RIDE_FARE',
ALTER COLUMN "rideId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "rides" ADD COLUMN     "commissionAmount" INTEGER,
ADD COLUMN     "paidAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "rider_wallets" (
    "userId" UUID NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rider_wallets_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "wallet_entries" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "WalletEntryType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "rideId" UUID,
    "paymentId" UUID,
    "note" TEXT,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wallet_entries_userId_createdAt_idx" ON "wallet_entries"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_entries_rideId_type_key" ON "wallet_entries"("rideId", "type");

-- CreateIndex
CREATE INDEX "payments_rideId_idx" ON "payments"("rideId");

-- CreateIndex
CREATE INDEX "payments_payerId_createdAt_idx" ON "payments"("payerId", "createdAt");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "rides"("id") ON DELETE SET NULL ON UPDATE CASCADE;

