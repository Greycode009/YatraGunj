/** Matching reacts to ride events: start searching, and stop when the ride closes. */
import type { EventBus } from '../../infrastructure/event-bus';
import type { MatchingService } from './matching.service';

export function registerMatchingListeners(events: EventBus, matching: MatchingService): void {
  events.subscribe('rides.requested', async ({ rideId }) => {
    await matching.startMatching(rideId);
  });

  events.subscribe('rides.status-changed', async ({ rideId, from, driverId }) => {
    if (from === 'BIDDING') await matching.onRideClosed(rideId, driverId);
  });
}
