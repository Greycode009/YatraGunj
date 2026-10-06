-- SOS: who pressed it, plain GPS numbers, emergency-contact SMS flag, acknowledgement.
ALTER TABLE "sos_alerts"
  ADD COLUMN "raisedAs" "Role",
  ADD COLUMN "lat" DOUBLE PRECISION,
  ADD COLUMN "lng" DOUBLE PRECISION,
  ADD COLUMN "contactNotified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "acknowledgedById" UUID,
  ADD COLUMN "acknowledgedAt" TIMESTAMP(3);

CREATE INDEX "sos_alerts_userId_createdAt_idx" ON "sos_alerts"("userId", "createdAt");
