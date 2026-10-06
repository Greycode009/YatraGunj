-- Shared rides: how many seats a rider's current shared passengers are using.
ALTER TABLE "driver_profiles" ADD COLUMN "sharedSeatsInUse" INTEGER NOT NULL DEFAULT 0;
-- Never negative (a bug in seat bookkeeping fails loudly instead of corrupting data).
ALTER TABLE "driver_profiles" ADD CONSTRAINT "driver_profiles_shared_seats_check" CHECK ("sharedSeatsInUse" >= 0);
