-- An admin can end a stuck ride without blaming the passenger or the rider.
ALTER TYPE "RideStatus" ADD VALUE 'CANCELLED_BY_ADMIN' AFTER 'CANCELLED_BY_DRIVER';
