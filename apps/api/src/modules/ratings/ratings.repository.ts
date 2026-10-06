/** All database access for the `ratings` table. */
import type { PrismaClient, Rating, Role } from '@prisma/client';

export class RatingsRepository {
  constructor(private readonly db: PrismaClient) {}

  create(data: {
    rideId: string;
    raterId: string;
    rateeId: string;
    raterRole: Role;
    score: number;
    tags: string[];
    comment: string | null;
  }): Promise<Rating> {
    return this.db.rating.create({ data });
  }

  findByRideAndRater(rideId: string, raterId: string): Promise<Rating | null> {
    return this.db.rating.findUnique({ where: { rideId_raterId: { rideId, raterId } } });
  }

  findManyByRater(raterId: string, rideIds: string[]): Promise<Array<{ rideId: string; score: number }>> {
    return this.db.rating.findMany({ where: { raterId, rideId: { in: rideIds } }, select: { rideId: true, score: true } });
  }

  findForRide(rideId: string): Promise<Rating[]> {
    return this.db.rating.findMany({ where: { rideId }, orderBy: { createdAt: 'asc' } });
  }

  findReceived(userId: string, limit: number): Promise<Rating[]> {
    return this.db.rating.findMany({ where: { rateeId: userId }, orderBy: { createdAt: 'desc' }, take: limit });
  }

  findLow(maxScore: number, limit: number): Promise<Rating[]> {
    return this.db.rating.findMany({ where: { score: { lte: maxScore } }, orderBy: { createdAt: 'desc' }, take: limit });
  }
}
