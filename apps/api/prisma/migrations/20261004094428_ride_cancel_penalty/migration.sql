-- AlterTable
ALTER TABLE "rides" ADD COLUMN     "cancelPenaltyFor" "Role";

-- CreateIndex
CREATE INDEX "rides_cancelPenaltyFor_cancelledAt_idx" ON "rides"("cancelPenaltyFor", "cancelledAt");
