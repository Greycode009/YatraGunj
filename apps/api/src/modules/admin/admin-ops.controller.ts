/**
 * Admin endpoints added in phase 7: rides, people, fares, insights.
 * Thin like every controller: validate input -> call a service -> send JSON.
 */
import type { Request, Response } from 'express';
import type { AdminRatingInsights, AdminRideDetail } from '@autoride/types';
import { currentUser } from '../../common/middleware/auth';
import type { BiddingService } from '../bidding/bidding.service';
import type { DriversService } from '../drivers/drivers.service';
import { userIdParamSchema } from '../drivers/drivers.schemas';
import type { PricingService } from '../pricing/pricing.service';
import type { RatingsService } from '../ratings/ratings.service';
import type { RidersService } from '../riders/riders.service';
import type { RidesService } from '../rides/rides.service';
import type { UsersService } from '../users/users.service';
import {
  adminReasonSchema,
  adminRidesQuerySchema,
  adminUsersQuerySchema,
  fareRuleIdParamSchema,
  insightsQuerySchema,
  nepalDayStart,
  RIDE_STATUS_GROUPS,
  rideIdParamSchema,
  updateFareRuleSchema,
} from './admin.schemas';
import type { AdminUsersService } from './admin-users.service';

/** Only people with at least this many ratings appear in "lowest rated" (fairer). */
const MIN_RATINGS_FOR_RANKING = 3;

export class AdminOpsController {
  constructor(
    private readonly rides: RidesService,
    private readonly bidding: BiddingService,
    private readonly ratings: RatingsService,
    private readonly pricing: PricingService,
    private readonly people: AdminUsersService,
    private readonly users: UsersService,
    private readonly riders: RidersService,
    private readonly drivers: DriversService,
  ) {}

  // ---------------------------------------------------------------- rides

  listRides = async (req: Request, res: Response): Promise<void> => {
    const q = adminRidesQuerySchema.parse(req.query);
    const dayMs = 24 * 3600 * 1000;
    res.json(
      await this.rides.adminList(
        {
          ...(q.group ? { statuses: [...RIDE_STATUS_GROUPS[q.group]] } : {}),
          ...(q.from ? { from: nepalDayStart(q.from) } : {}),
          ...(q.to ? { to: new Date(nepalDayStart(q.to).getTime() + dayMs) } : {}),
          ...(q.userId ? { userId: q.userId } : {}),
        },
        q.limit,
        q.cursor,
      ),
    );
  };

  rideDetail = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const [base, offers, ratings] = await Promise.all([
      this.rides.adminDetail(rideId),
      this.bidding.allOffersForRide(rideId),
      this.ratings.forRide(rideId),
    ]);
    const users = await this.users.getManyByIds(offers.map((o) => o.driverId));
    const body: AdminRideDetail = {
      ...base,
      offers: offers.map((o) => ({
        id: o.id,
        rider: { userId: o.driverId, name: users.get(o.driverId)?.name ?? null, phone: users.get(o.driverId)?.phone ?? '' },
        amount: o.amount,
        isCounterOffer: o.isCounterOffer,
        status: o.status,
        distanceMeters: o.distanceMeters,
        createdAt: o.createdAt.toISOString(),
      })),
      ratings: ratings.map((r) => ({
        raterRole: r.raterRole,
        score: r.score,
        tags: r.tags,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
      })),
    };
    res.json(body);
  };

  cancelRide = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const { reason } = adminReasonSchema.parse(req.body);
    await this.rides.adminCancel(currentUser(req).id, rideId, reason);
    req.log.info({ rideId, reason }, 'admin cancelled ride');
    await this.rideDetail(req, res);
  };

  // ---------------------------------------------------------------- people

  listUsers = async (req: Request, res: Response): Promise<void> => {
    const { limit, cursor, ...filter } = adminUsersQuerySchema.parse(req.query);
    res.json(await this.people.list(filter, limit, cursor));
  };

  userDetail = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    res.json(await this.people.detail(userId));
  };

  blockUser = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    const { reason } = adminReasonSchema.parse(req.body);
    res.json(await this.people.block(currentUser(req).id, userId, reason));
  };

  unblockUser = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    res.json(await this.people.unblock(currentUser(req).id, userId));
  };

  // ---------------------------------------------------------------- fares

  listFares = async (_req: Request, res: Response): Promise<void> => {
    res.json(await this.pricing.listRules());
  };

  updateFare = async (req: Request, res: Response): Promise<void> => {
    const { id } = fareRuleIdParamSchema.parse(req.params);
    const patch = updateFareRuleSchema.parse(req.body);
    const rule = await this.pricing.updateRule(id, patch);
    req.log.info({ fareRuleId: id, patch }, 'admin updated fare rule');
    res.json(rule);
  };

  // ---------------------------------------------------------------- insights

  cancellations = async (req: Request, res: Response): Promise<void> => {
    const { days } = insightsQuerySchema.parse(req.query);
    res.json(await this.rides.cancellationInsights(days));
  };

  ratingInsights = async (_req: Request, res: Response): Promise<void> => {
    const [lowRiders, lowPassengers, recentLow] = await Promise.all([
      this.drivers.lowestRated(MIN_RATINGS_FOR_RANKING, 10),
      this.riders.lowestRated(MIN_RATINGS_FOR_RANKING, 10),
      this.ratings.recentLow(30),
    ]);
    const users = await this.users.getManyByIds([...lowRiders, ...lowPassengers].map((p) => p.userId));
    const row = (p: { userId: string; ratingAvg: number; ratingCount: number }) => ({
      userId: p.userId,
      name: users.get(p.userId)?.name ?? null,
      phone: users.get(p.userId)?.phone ?? '',
      ratingAvg: Math.round(p.ratingAvg * 10) / 10,
      ratingCount: p.ratingCount,
    });
    const body: AdminRatingInsights = {
      lowestRiders: lowRiders.map(row),
      lowestPassengers: lowPassengers.map(row),
      recentLow,
    };
    res.json(body);
  };
}
