/**
 * Location reacts to other modules' events:
 *  - a suspended or blocked driver is pushed offline immediately
 *  - while a driver is on a ride, their GPS is forwarded to the ride room
 */
import type { RideStatus } from '@autoride/types';
import type { EventBus } from '../../infrastructure/event-bus';
import type { LocationService } from './location.service';

const ON_THE_WAY_OR_DRIVING: RideStatus[] = ['DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'ARRIVED', 'IN_PROGRESS'];

export function registerLocationListeners(events: EventBus, location: LocationService): void {
  events.subscribe('drivers.suspended', async ({ userId }) => {
    await location.goOffline(userId, 'suspended');
  });

  // A blocked account can't be online either.
  events.subscribe('users.blocked', async ({ userId }) => {
    await location.goOffline(userId, 'suspended');
  });

  events.subscribe('rides.status-changed', async ({ rideId, driverId, to }) => {
    if (!driverId) return;
    if (ON_THE_WAY_OR_DRIVING.includes(to)) await location.startRideTracking(driverId, rideId);
    else await location.stopRideTracking(driverId, rideId);
  });
}
