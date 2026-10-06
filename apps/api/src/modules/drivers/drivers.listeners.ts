/** First login to the driver app -> create an empty driver profile (status PENDING_DOCUMENTS). */
import type { EventBus } from '../../infrastructure/event-bus';
import type { DriversService } from './drivers.service';

export function registerDriverListeners(events: EventBus, drivers: DriversService): void {
  events.subscribe('users.registered', async ({ userId, role }) => {
    if (role === 'DRIVER') await drivers.ensureProfile(userId);
  });

  events.subscribe('users.role-added', async ({ userId, role }) => {
    if (role === 'DRIVER') await drivers.ensureProfile(userId);
  });

  // A passenger rated this rider -> recalculate their average.
  events.subscribe('ratings.created', async ({ rateeId, rateeRole }) => {
    if (rateeRole === 'DRIVER') await drivers.recomputeRating(rateeId);
  });
}
