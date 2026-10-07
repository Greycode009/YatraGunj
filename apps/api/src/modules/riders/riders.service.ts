import type { RiderProfile } from '@prisma/client';
import { type EmergencyContact, RECENT_PLACES_LIMIT, type RecentPlace, type SavedPlace, type SavedPlaceKind, type SavedPlacesView } from '@autoride/types';
import { NotFoundError } from '../../common/errors';
import type { Tx } from '../../infrastructure/transaction';
import type { RidersRepository } from './riders.repository';

export class RidersService {
  constructor(private readonly riders: RidersRepository) {}

  ensureProfile(userId: string): Promise<RiderProfile> {
    return this.riders.ensureProfile(userId);
  }

  async getByUserId(userId: string): Promise<RiderProfile> {
    const profile = await this.riders.findByUserId(userId);
    if (!profile) throw new NotFoundError('Rider profile');
    return profile;
  }

  /** userId -> rating (riders without a profile count as 5.0). */
  async getRatings(userIds: string[]): Promise<Map<string, number>> {
    const profiles = userIds.length > 0 ? await this.riders.findByUserIds(userIds) : [];
    return new Map(profiles.map((p) => [p.userId, Math.round(p.ratingAvg * 10) / 10]));
  }

  recomputeRating(userId: string): Promise<void> {
    return this.riders.recomputeRating(userId);
  }

  // ----- emergency contact (gets an SMS with a live link when the passenger presses SOS)

  async getEmergencyContact(userId: string): Promise<EmergencyContact | null> {
    const p = await this.riders.findByUserId(userId);
    return p?.emergencyContactName && p.emergencyContactPhone ? { name: p.emergencyContactName, phone: p.emergencyContactPhone } : null;
  }

  async setEmergencyContact(userId: string, contact: EmergencyContact | null): Promise<EmergencyContact | null> {
    await this.riders.setEmergencyContact(userId, contact);
    return contact;
  }

  // ----- saved places: Home / Work shortcuts + where they went recently

  async getPlaces(userId: string): Promise<SavedPlacesView> {
    const [saved, rides] = await Promise.all([this.riders.listSavedPlaces(userId), this.riders.recentCompletedRides(userId, 25)]);
    const recent: RecentPlace[] = [];
    for (const ride of rides) {
      const place = { lat: ride.dropLat, lng: ride.dropLng };
      // the same spot twice (within ~100 m) is shown once; Home/Work are already shortcuts
      if ([...saved, ...recent].some((p) => isSameSpot(p, place))) continue;
      recent.push({ ...place, landmark: ride.dropLandmark, lastUsedAt: (ride.completedAt ?? ride.requestedAt).toISOString() });
      if (recent.length >= RECENT_PLACES_LIMIT) break;
    }
    return { saved: saved.map(toSavedPlace), recent };
  }

  async setPlace(userId: string, kind: SavedPlaceKind, place: { lat: number; lng: number; landmark: string | null }): Promise<SavedPlace> {
    return toSavedPlace(await this.riders.upsertSavedPlace(userId, kind, place));
  }

  removePlace(userId: string, kind: SavedPlaceKind): Promise<void> {
    return this.riders.deleteSavedPlace(userId, kind);
  }

  // ----- admin

  async getProfiles(userIds: string[]): Promise<Map<string, RiderProfile>> {
    const profiles = userIds.length > 0 ? await this.riders.findByUserIds(userIds) : [];
    return new Map(profiles.map((p) => [p.userId, p]));
  }

  lowestRated(minCount: number, limit: number): Promise<RiderProfile[]> {
    return this.riders.lowestRated(minCount, limit);
  }

  // ----- used by the rides module (inside its transactions) -----

  claimActiveRide(userId: string, rideId: string, tx: Tx): Promise<boolean> {
    return this.riders.claimActiveRide(userId, rideId, tx);
  }

  releaseActiveRide(userId: string, rideId: string, tx?: Tx): Promise<void> {
    return this.riders.releaseActiveRide(userId, rideId, tx);
  }

  incrementTotalRides(userId: string, tx?: Tx): Promise<void> {
    return this.riders.incrementTotalRides(userId, tx);
  }
}

function toSavedPlace(p: { kind: SavedPlaceKind; lat: number; lng: number; landmark: string | null }): SavedPlace {
  return { kind: p.kind, lat: p.lat, lng: p.lng, landmark: p.landmark };
}

/** Roughly the same spot: within ~100 m (0.001 degrees is about 110 m). */
function isSameSpot(a: { lat: number; lng: number }, b: { lat: number; lng: number }): boolean {
  return Math.abs(a.lat - b.lat) < 0.001 && Math.abs(a.lng - b.lng) < 0.001;
}
