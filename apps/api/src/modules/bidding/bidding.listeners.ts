/** When a ride stops taking offers without one being accepted, close the open offers. */
import type { EventBus } from '../../infrastructure/event-bus';
import type { BiddingService } from './bidding.service';

export function registerBiddingListeners(events: EventBus, bidding: BiddingService): void {
  events.subscribe('rides.status-changed', async ({ rideId, from, to }) => {
    if (from === 'BIDDING' && to !== 'DRIVER_ARRIVING' && to !== 'DRIVER_ASSIGNED') {
      await bidding.closeOpenOffers(rideId);
    }
  });
}
