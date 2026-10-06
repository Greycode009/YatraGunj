/**
 * Fare estimates: route distance/time from the maps provider + the active fare rule.
 * Riders book "any auto", so we price with the e-rickshaw rule (most autos in
 * Nepalgunj are electric). Admins edit the rules in the admin panel.
 */
import type { FareRule } from '@prisma/client';
import { type AdminFareRule, ErrorCode, type FareEstimate, type LatLng, SHARED_RIDE, sharedSeatFare, type UpdateFareRuleRequest } from '@autoride/types';
import { AppError, NotFoundError } from '../../common/errors';
import type { MapsProvider } from '../../infrastructure/maps/maps';
import { calculateFare } from './pricing.rules';
import type { PricingRepository } from './pricing.repository';

export class PricingService {
  constructor(
    private readonly pricing: PricingRepository,
    private readonly maps: MapsProvider,
  ) {}

  async estimate(pickup: LatLng, drop: LatLng): Promise<FareEstimate> {
    const [rule, sharedRule] = await Promise.all([
      this.pricing.findActiveRule('E_RICKSHAW', 'PRIVATE'),
      this.pricing.findActiveRule('E_RICKSHAW', 'SHARED'),
    ]);
    if (!rule) throw new AppError(ErrorCode.NO_FARE_RULE, 'No active fare rule', 503);

    const route = await this.maps.route(pickup, drop);
    const fare = calculateFare(rule, route.distanceMeters, route.durationSeconds);

    return {
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      ...fare,
      currency: 'NPR',
      // Switch shared rides off by making the shared fare rule inactive (admin → Fares).
      shared: sharedRule
        ? { perSeatFare: sharedSeatFare(sharedRule, route.distanceMeters, route.durationSeconds), maxSeats: SHARED_RIDE.maxSeatsPerBooking }
        : null,
    };
  }

  /** AutoRide's commission % for this kind of ride (from the active fare rule; 10% if none). */
  async commissionPercent(rideType: 'PRIVATE' | 'SHARED'): Promise<number> {
    return (await this.pricing.findActiveRule('E_RICKSHAW', rideType))?.commissionPercent ?? 10;
  }

  // ----- admin

  async listRules(): Promise<AdminFareRule[]> {
    return (await this.pricing.listAll()).map(toAdminRule);
  }

  /** New prices apply to the next estimate (rides already requested keep their price). */
  async updateRule(id: string, patch: UpdateFareRuleRequest): Promise<AdminFareRule> {
    const current = await this.pricing.findById(id);
    if (!current) throw new NotFoundError('Fare rule');
    const next = { ...current, ...patch };
    if (next.bidMinPercent > 100 || next.bidMaxPercent < 100 || next.bidMinPercent >= next.bidMaxPercent) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Offer range must include 100% (min below, max above)');
    }
    if (next.minimumFare < next.baseFare) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Minimum fare cannot be lower than the base fare');
    }
    return toAdminRule(await this.pricing.update(id, patch));
  }
}

function toAdminRule(r: FareRule): AdminFareRule {
  return {
    id: r.id,
    name: r.name,
    vehicleType: r.vehicleType,
    rideType: r.rideType,
    baseFare: r.baseFare,
    minimumFare: r.minimumFare,
    perKmRate: r.perKmRate,
    perMinuteRate: r.perMinuteRate,
    bidMinPercent: r.bidMinPercent,
    bidMaxPercent: r.bidMaxPercent,
    commissionPercent: r.commissionPercent,
    isActive: r.isActive,
    updatedAt: r.updatedAt.toISOString(),
  };
}
