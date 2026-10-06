-- DropIndex
DROP INDEX "driver_profiles_verificationStatus_idx";

-- AlterTable
ALTER TABLE "driver_profiles" ADD COLUMN     "submittedAt" TIMESTAMP(3),
ADD COLUMN     "suspendedReason" TEXT;

-- CreateIndex
CREATE INDEX "driver_profiles_verificationStatus_submittedAt_idx" ON "driver_profiles"("verificationStatus", "submittedAt");
