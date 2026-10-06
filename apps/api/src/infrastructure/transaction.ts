/**
 * Database transactions across modules.
 *
 * Some actions must change several tables together or not at all — e.g.
 * "assign driver": update the ride (rides module), mark the driver busy (drivers
 * module), close the other offers (bidding module). Each module still uses only
 * its own repository; we just pass the same transaction `tx` to all of them:
 *
 *   await transactions.run(async (tx) => {
 *     await ridesRepo.assign(rideId, driverId, tx);
 *     await driversService.claimRide(driverId, rideId, tx);
 *   });
 *
 * If anything throws inside, Postgres undoes every change.
 */
import type { Prisma, PrismaClient } from '@prisma/client';

/** A Prisma client bound to a running transaction. */
export type Tx = Prisma.TransactionClient;

/** Repositories accept either the normal client or a transaction. */
export type Db = PrismaClient | Tx;

export class TransactionRunner {
  constructor(private readonly db: PrismaClient) {}

  run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    // maxWait: how long to wait for a free DB connection when the server is busy
    return this.db.$transaction(fn, { maxWait: 10_000, timeout: 10_000 });
  }
}
