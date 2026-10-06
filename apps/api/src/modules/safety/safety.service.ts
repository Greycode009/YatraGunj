/**
 * Safety: SOS alerts and live trip-share links.
 *
 * SOS: saves an alert (with phone GPS) for the admin panel, and — for a
 * passenger on a ride — texts their emergency contact a live tracking link.
 * Pressing SOS again within 10 minutes returns the same alert (no SMS spam).
 *
 * Share links: a secret URL anyone can open (no login) to watch one ride live.
 * It shows first names and the plate only — never phone numbers.
 */
import { randomBytes } from 'node:crypto';
import type { Ride, SosAlert } from '@prisma/client';
import {
  ACTIVE_RIDE_STATUSES,
  type AdminSosAlert,
  ErrorCode,
  POLICE_PHONE,
  type RaiseSosRequest,
  type SharedTripView,
  type SosResult,
  type SosStatus,
  type TripShareLinkView,
} from '@autoride/types';
import { translate } from '@autoride/i18n';
import { ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import { config } from '../../config/env';
import type { AttemptLimiter } from '../../infrastructure/attempt-limiter';
import type { EventBus } from '../../infrastructure/event-bus';
import { logger } from '../../infrastructure/logger';
import type { SmsProvider } from '../../infrastructure/sms/sms';
import type { DriversService } from '../drivers/drivers.service';
import type { LocationService } from '../location/location.service';
import type { RidersService } from '../riders/riders.service';
import type { RidesService, Viewer } from '../rides/rides.service';
import type { UsersService } from '../users/users.service';
import type { SafetyRepository } from './safety.repository';

/** Pressing SOS again within this time = the same alert. */
const SOS_DEDUPE_MS = 10 * 60_000;
const SOS_SMS_PER_DAY = 3;
/** Share links work this long (the page says "ended" once the ride is over). */
const SHARE_LINK_HOURS = 12;

const firstName = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] ?? null;

export class SafetyService {
  constructor(
    private readonly repo: SafetyRepository,
    private readonly rides: RidesService,
    private readonly riders: RidersService,
    private readonly users: UsersService,
    private readonly drivers: DriversService,
    private readonly location: LocationService,
    private readonly sms: SmsProvider,
    private readonly events: EventBus,
    private readonly limiter: AttemptLimiter,
  ) {}

  // ---------------------------------------------------------------- SOS

  async raiseSos(userId: string, input: RaiseSosRequest): Promise<SosResult> {
    const { ride, viewer } = await this.findRide(userId, input.rideId);

    // One open alert per person at a time (whatever ride id is sent) — no SMS spam.
    const recent = await this.repo.findRecentUnresolved(userId, new Date(Date.now() - SOS_DEDUPE_MS));
    if (recent) return toResult(recent);

    const sos = await this.repo.createSos({
      userId,
      rideId: ride?.id ?? null,
      raisedAs: viewer?.role ?? null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
    });
    logger.warn({ sosId: sos.id, userId, rideId: ride?.id }, '🚨 SOS raised');

    let contactNotified = false;
    if (ride && viewer?.role === 'RIDER') contactNotified = await this.textEmergencyContact(userId, ride);
    if (contactNotified) await this.repo.markContactNotified(sos.id);

    await this.events.publish('safety.sos-raised', { sosId: sos.id, userId, rideId: ride?.id ?? null });
    return { ...toResult(sos), contactNotified };
  }

  /** The ride the SOS is about: the given one (must be yours), else your live ride as passenger or rider. */
  private async findRide(userId: string, rideId?: string): Promise<{ ride: Ride | null; viewer: Viewer | null }> {
    if (rideId) {
      const viewer = await this.rides.resolveViewer(rideId, userId);
      const ride = await this.rides.getById(rideId);
      // Only a live ride (or one that ended in the last 30 min) — not any ride from the past.
      const ended = ride.completedAt ?? ride.cancelledAt;
      const recent = ACTIVE_RIDE_STATUSES.includes(ride.status) || (ended !== null && Date.now() - ended.getTime() < 30 * 60_000);
      return recent ? { ride, viewer } : { ride: null, viewer: null };
    }
    for (const role of ['RIDER', 'DRIVER'] as const) {
      const active = await this.rides.getActive({ userId, role });
      if (active) return { ride: await this.rides.getById(active.id), viewer: { userId, role } };
    }
    return { ride: null, viewer: null };
  }

  private async textEmergencyContact(userId: string, ride: Ride): Promise<boolean> {
    const contact = await this.riders.getEmergencyContact(userId);
    if (!contact) return false;
    // At most 3 SOS texts per person per day (protects the contact and our SMS bill).
    if ((await this.limiter.hit(`sos-sms:${userId}`, SOS_SMS_PER_DAY, 24 * 3600)).blocked) {
      logger.warn({ userId }, 'SOS SMS daily limit reached');
      return false;
    }
    try {
      const [user, link] = await Promise.all([this.users.getById(userId), this.shareLinkFor(ride, userId)]);
      const text = translate(user.language, 'sms.sos', { name: user.name ?? user.phone, phone: user.phone, url: link.url });
      await this.sms.send(contact.phone, text);
      return true;
    } catch (err: unknown) {
      logger.error({ err, userId }, 'SOS: emergency contact SMS failed');
      return false;
    }
  }

  // ---------------------------------------------------------------- share links

  /** Passenger: get (or create) the live tracking link for their ride. */
  async createShareLink(userId: string, rideId: string): Promise<TripShareLinkView> {
    const ride = await this.rides.getById(rideId);
    if (ride.riderId !== userId) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Only the passenger can share this ride');
    if (!ACTIVE_RIDE_STATUSES.includes(ride.status)) {
      throw new ConflictError('This ride is over', ErrorCode.INVALID_STATUS_TRANSITION);
    }
    return this.shareLinkFor(ride, userId);
  }

  private async shareLinkFor(ride: Ride, userId: string): Promise<TripShareLinkView> {
    const link =
      (await this.repo.findValidLinkForRide(ride.id)) ??
      (await this.repo.createLink({
        rideId: ride.id,
        token: randomBytes(16).toString('base64url'), // 128 random bits: can't be guessed
        createdById: userId,
        expiresAt: new Date(Date.now() + SHARE_LINK_HOURS * 3600 * 1000),
      }));
    return { url: `${config.publicBaseUrl}/t/${link.token}`, expiresAt: link.expiresAt.toISOString() };
  }

  /** Public (no login): what the tracking page shows. */
  async getSharedTrip(token: string): Promise<SharedTripView> {
    const link = await this.repo.findLinkByToken(token);
    if (!link || link.revokedAt || link.expiresAt < new Date()) throw new NotFoundError('Trip');
    const ride = await this.rides.getById(link.rideId);
    const live = ACTIVE_RIDE_STATUSES.includes(ride.status);

    const [passenger, riderInfo, riderLocation] = await Promise.all([
      this.users.getById(ride.riderId),
      ride.driverId ? this.drivers.getPublicInfo([ride.driverId]).then((m) => m.get(ride.driverId!)) : Promise.resolve(undefined),
      live && ride.driverId ? this.location.getDriverPosition(ride.driverId) : Promise.resolve(null),
    ]);
    return {
      status: ride.status,
      live,
      passengerFirstName: firstName(passenger.name),
      pickup: { lat: ride.pickupLat, lng: ride.pickupLng, landmark: ride.pickupLandmark },
      drop: { lat: ride.dropLat, lng: ride.dropLng, landmark: ride.dropLandmark },
      rider: riderInfo
        ? { firstName: firstName(riderInfo.name), plateNumber: riderInfo.plateNumber, vehicleColor: riderInfo.vehicleColor }
        : null,
      riderLocation,
      updatedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------- admin

  countUnresolved(): Promise<number> {
    return this.repo.countUnresolved();
  }

  async adminList(status: SosStatus | undefined, limit = 50): Promise<AdminSosAlert[]> {
    const alerts = await this.repo.listSos(status, limit);
    const rides = new Map((await this.rides.getManyByIds(alerts.flatMap((a) => (a.rideId ? [a.rideId] : [])))).map((r) => [r.id, r]));
    const rideList = [...rides.values()];
    const driverIds = rideList.flatMap((r) => (r.driverId ? [r.driverId] : []));
    const [users, driverInfo] = await Promise.all([
      this.users.getManyByIds([...alerts.map((a) => a.userId), ...rideList.map((r) => r.riderId), ...driverIds]),
      this.drivers.getPublicInfo(driverIds),
    ]);
    const person = (id: string) => ({ userId: id, name: users.get(id)?.name ?? null, phone: users.get(id)?.phone ?? '' });

    return Promise.all(
      alerts.map(async (a): Promise<AdminSosAlert> => {
        const ride = a.rideId ? rides.get(a.rideId) : undefined;
        const riderLocation =
          ride?.driverId && a.status !== 'RESOLVED' && ACTIVE_RIDE_STATUSES.includes(ride.status)
            ? await this.location.getDriverPosition(ride.driverId)
            : null;
        return {
          id: a.id,
          status: a.status,
          createdAt: a.createdAt.toISOString(),
          acknowledgedAt: a.acknowledgedAt?.toISOString() ?? null,
          resolvedAt: a.resolvedAt?.toISOString() ?? null,
          note: a.note,
          person: person(a.userId),
          raisedAs: a.raisedAs === 'RIDER' || a.raisedAs === 'DRIVER' ? a.raisedAs : null,
          lat: a.lat,
          lng: a.lng,
          contactNotified: a.contactNotified,
          ride: ride
            ? {
                id: ride.id,
                status: ride.status,
                pickupLandmark: ride.pickupLandmark,
                dropLandmark: ride.dropLandmark,
                passenger: person(ride.riderId),
                rider: ride.driverId ? { ...person(ride.driverId), plateNumber: driverInfo.get(ride.driverId)?.plateNumber ?? null } : null,
                riderLocation,
              }
            : null,
        };
      }),
    );
  }

  async acknowledge(adminId: string, id: string): Promise<void> {
    await this.getSos(id);
    if (!(await this.repo.acknowledge(id, adminId))) {
      throw new ConflictError('This SOS is already being handled', ErrorCode.INVALID_STATUS_TRANSITION);
    }
    logger.info({ adminId, sosId: id }, 'SOS acknowledged');
  }

  async resolve(adminId: string, id: string, note: string): Promise<void> {
    await this.getSos(id);
    if (!(await this.repo.resolve(id, adminId, note))) {
      throw new ConflictError('This SOS is already resolved', ErrorCode.INVALID_STATUS_TRANSITION);
    }
    logger.info({ adminId, sosId: id }, 'SOS resolved');
  }

  private async getSos(id: string): Promise<SosAlert> {
    const sos = await this.repo.findSos(id);
    if (!sos) throw new NotFoundError('SOS alert');
    return sos;
  }
}

function toResult(sos: SosAlert): SosResult {
  return { id: sos.id, status: sos.status, contactNotified: sos.contactNotified, policePhone: POLICE_PHONE };
}

