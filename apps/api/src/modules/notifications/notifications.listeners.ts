/**
 * Which events become push notifications (and for whom).
 * In code: RIDER = passenger (passenger app), DRIVER = rider (rider app).
 */
import type { EventBus } from '../../infrastructure/event-bus';
import type { DriversService } from '../drivers/drivers.service';
import type { UsersService } from '../users/users.service';
import type { NotificationsService } from './notifications.service';

const rupees = (paisa: number) => `Rs ${Math.round(paisa / 100)}`;
const distance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

export function registerNotificationListeners(
  events: EventBus,
  push: NotificationsService,
  users: UsersService,
  drivers: DriversService,
): void {
  // Riders nearby got a new request.
  events.subscribe('matching.dispatched', async ({ rideId, offeredFare, drivers: asked }) => {
    const distances = new Map(asked.map((d) => [d.driverId, d.pickupDistanceMeters]));
    await push.notify(
      asked.map((d) => d.driverId),
      'DRIVER',
      'newRequest',
      (id) => ({ price: rupees(offeredFare), distance: distance(distances.get(id) ?? 0) }),
      { type: 'request', rideId },
    );
  });

  // Passenger got an offer.
  events.subscribe('bidding.offer-placed', async ({ rideId, riderId, driverId, amount }) => {
    const rider = await users.getById(driverId);
    await push.notify([riderId], 'RIDER', 'newOffer', () => ({ price: rupees(amount), name: rider.name ?? '' }), { type: 'ride', rideId });
  });

  // Ride progress and cancellations.
  events.subscribe('rides.status-changed', async ({ rideId, riderId, driverId, to }) => {
    const data = { type: 'ride' as const, rideId };
    switch (to) {
      case 'DRIVER_ARRIVING': {
        const info = driverId ? (await drivers.getPublicInfo([driverId])).get(driverId) : undefined;
        await push.notify([riderId], 'RIDER', 'riderComing', () => ({ name: info?.name ?? '', plate: info?.plateNumber ?? '' }), data);
        break;
      }
      case 'ARRIVED': {
        const rider = driverId ? await users.getById(driverId) : null;
        await push.notify([riderId], 'RIDER', 'riderArrived', () => ({ name: rider?.name ?? '' }), data);
        break;
      }
      case 'CANCELLED_BY_DRIVER':
        await push.notify([riderId], 'RIDER', 'cancelledByRider', undefined, data);
        break;
      case 'CANCELLED_BY_RIDER':
        if (driverId) await push.notify([driverId], 'DRIVER', 'cancelledByPassenger', undefined, data);
        break;
      case 'CANCELLED_BY_ADMIN':
        await push.notify([riderId], 'RIDER', 'cancelledByAdmin', undefined, data);
        if (driverId) await push.notify([driverId], 'DRIVER', 'cancelledByAdmin', undefined, data);
        break;
      case 'NO_DRIVER_FOUND':
      case 'EXPIRED':
        await push.notify([riderId], 'RIDER', 'noAuto', undefined, data);
        break;
      default:
        break;
    }
  });

  // Rider registration results.
  events.subscribe('drivers.approved', async ({ userId }) => {
    await push.notify([userId], 'DRIVER', 'approved', undefined, { type: 'account' });
  });
  events.subscribe('drivers.rejected', async ({ userId, reason }) => {
    await push.notify([userId], 'DRIVER', 'rejected', () => ({ reason }), { type: 'account' });
  });
  events.subscribe('drivers.suspended', async ({ userId, reason }) => {
    await push.notify([userId], 'DRIVER', 'suspended', () => ({ reason }), { type: 'account' });
  });

  // A blocked account's phones stop getting anything.
  events.subscribe('users.blocked', async ({ userId }) => {
    await push.forgetUser(userId);
  });
}
