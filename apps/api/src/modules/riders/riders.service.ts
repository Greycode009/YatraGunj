import type { RiderProfile } from '@prisma/client';
import type { EmergencyContact } from '@autoride/types';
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
