/**
 * Ratings: after a COMPLETED ride, the passenger rates the rider and the rider
 * rates the passenger (once each). Profile averages are updated by listeners
 * in the drivers/riders modules when 'ratings.created' is published.
 */
import { Prisma, type Rating } from '@prisma/client';
import { type AdminRatingRow, ErrorCode, PASSENGER_TAGS, RIDER_TAGS, type RatingView } from '@autoride/types';
import { AppError, ConflictError } from '../../common/errors';
import type { EventBus } from '../../infrastructure/event-bus';
import type { RidesService } from '../rides/rides.service';
import type { UsersService } from '../users/users.service';
import type { RatingsRepository } from './ratings.repository';
import type { SubmitRatingInput } from './ratings.schemas';

/** A trip can be rated for this long after it ends. */
const RATING_WINDOW_DAYS = 7;

export class RatingsService {
  constructor(
    private readonly ratings: RatingsRepository,
    private readonly rides: RidesService,
    private readonly users: UsersService,
    private readonly events: EventBus,
  ) {}

  async submit(userId: string, rideId: string, input: SubmitRatingInput): Promise<RatingView> {
    const viewer = await this.rides.resolveViewer(rideId, userId); // also checks it is my ride
    const ride = await this.rides.getById(rideId);
    if (ride.status !== 'COMPLETED' || !ride.completedAt || !ride.driverId) {
      throw new AppError(ErrorCode.RATING_NOT_ALLOWED, 'Only finished trips can be rated');
    }
    if (Date.now() - ride.completedAt.getTime() > RATING_WINDOW_DAYS * 24 * 3600 * 1000) {
      throw new AppError(ErrorCode.RATING_NOT_ALLOWED, 'This trip is too old to rate');
    }

    // The passenger rates the rider (driver) and vice versa; each side has its own tags.
    const rateeId = viewer.role === 'RIDER' ? ride.driverId : ride.riderId;
    const allowedTags: readonly string[] = viewer.role === 'RIDER' ? RIDER_TAGS : PASSENGER_TAGS;
    const badTag = input.tags.find((t) => !allowedTags.includes(t));
    if (badTag) throw new AppError(ErrorCode.VALIDATION_FAILED, `Unknown tag "${badTag}"`);

    let rating: Rating;
    try {
      rating = await this.ratings.create({
        rideId,
        raterId: userId,
        rateeId,
        raterRole: viewer.role,
        score: input.score,
        tags: [...new Set(input.tags)],
        comment: input.comment ? input.comment : null,
      });
    } catch (err) {
      // The unique (rideId, raterId) index makes double taps and retries safe.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('You already rated this trip', ErrorCode.ALREADY_RATED);
      }
      throw err;
    }

    await this.events.publish('ratings.created', {
      rideId,
      rateeId,
      rateeRole: viewer.role === 'RIDER' ? 'DRIVER' : 'RIDER',
      score: rating.score,
    });
    return toView(rating);
  }

  /** The rating I gave for this ride, or null. */
  async mine(userId: string, rideId: string): Promise<RatingView | null> {
    await this.rides.resolveViewer(rideId, userId);
    const rating = await this.ratings.findByRideAndRater(rideId, userId);
    return rating ? toView(rating) : null;
  }

  // ----- admin

  async forRide(rideId: string): Promise<Rating[]> {
    return this.ratings.findForRide(rideId);
  }

  async receivedBy(userId: string, limit = 20): Promise<AdminRatingRow[]> {
    return this.toAdminRows(await this.ratings.findReceived(userId, limit));
  }

  /** 1–2 star ratings, newest first. */
  async recentLow(limit = 30): Promise<AdminRatingRow[]> {
    return this.toAdminRows(await this.ratings.findLow(2, limit));
  }

  private async toAdminRows(rows: Rating[]): Promise<AdminRatingRow[]> {
    const users = await this.users.getManyByIds(rows.flatMap((r) => [r.raterId, r.rateeId]));
    const person = (id: string) => ({ userId: id, name: users.get(id)?.name ?? null, phone: users.get(id)?.phone ?? '' });
    return rows.map((r) => ({
      rideId: r.rideId,
      score: r.score,
      tags: r.tags,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      raterRole: r.raterRole,
      rater: person(r.raterId),
      ratee: person(r.rateeId),
    }));
  }

  /** rideId -> score I gave (for history lists). */
  async myScores(userId: string, rideIds: string[]): Promise<Map<string, number>> {
    if (rideIds.length === 0) return new Map();
    const rows = await this.ratings.findManyByRater(userId, rideIds);
    return new Map(rows.map((r) => [r.rideId, r.score]));
  }
}

function toView(r: Rating): RatingView {
  return { rideId: r.rideId, score: r.score, tags: r.tags, comment: r.comment, createdAt: r.createdAt.toISOString() };
}
