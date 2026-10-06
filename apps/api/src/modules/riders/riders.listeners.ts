/**
 * What the riders module does when other modules emit events.
 * - first login to the passenger app -> create their profile
 * - a rider rated them -> recalculate their average rating
 */
import type { EventBus } from '../../infrastructure/event-bus';
import type { RidersService } from './riders.service';

export function registerRiderListeners(events: EventBus, riders: RidersService): void {
  events.subscribe('users.registered', async ({ userId, role }) => {
    if (role === 'RIDER') await riders.ensureProfile(userId);
  });

  events.subscribe('users.role-added', async ({ userId, role }) => {
    if (role === 'RIDER') await riders.ensureProfile(userId);
  });

  events.subscribe('ratings.created', async ({ rateeId, rateeRole }) => {
    if (rateeRole === 'RIDER') await riders.recomputeRating(rateeId);
  });
}
