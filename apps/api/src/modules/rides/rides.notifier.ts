/**
 * Pushes ride changes to the phones over Socket.IO.
 *
 * Each person gets their own version of the ride (the rider sees the trip code,
 * the driver doesn't), so we send to personal rooms rider:<id> / driver:<id>.
 * Once a driver is assigned, both also join ride:<rideId> — the room the
 * driver's live GPS is broadcast to.
 */
import { SocketEvents, SocketRooms } from '@autoride/types';
import type { EventBus } from '../../infrastructure/event-bus';
import type { Realtime } from '../../infrastructure/socket';
import { TERMINAL_STATUSES } from './rides.rules';
import type { RidesService } from './rides.service';

export function registerRideNotifier(events: EventBus, rides: RidesService, realtime: Realtime): void {
  events.subscribe('rides.status-changed', async ({ rideId, riderId, driverId, to }) => {
    const ride = await rides.getById(rideId);
    const riderRoom = SocketRooms.rider(riderId);
    const rideRoom = SocketRooms.ride(rideId);

    realtime.emitToRoom(riderRoom, SocketEvents.RIDE_UPDATED, await rides.toView(ride, { userId: riderId, role: 'RIDER' }));

    if (driverId) {
      const driverRoom = SocketRooms.driver(driverId);
      realtime.emitToRoom(driverRoom, SocketEvents.RIDE_UPDATED, await rides.toView(ride, { userId: driverId, role: 'DRIVER' }));

      if (TERMINAL_STATUSES.includes(to)) {
        realtime.leaveRoom(riderRoom, rideRoom);
        realtime.leaveRoom(driverRoom, rideRoom);
      } else {
        realtime.joinRoom(riderRoom, rideRoom);
        realtime.joinRoom(driverRoom, rideRoom);
      }
    }
  });

  // Not a status change (e.g. paid online): just send everyone the fresh ride.
  events.subscribe('rides.updated', async ({ rideId, riderId, driverId }) => {
    const ride = await rides.getById(rideId);
    realtime.emitToRoom(SocketRooms.rider(riderId), SocketEvents.RIDE_UPDATED, await rides.toView(ride, { userId: riderId, role: 'RIDER' }));
    if (driverId) {
      realtime.emitToRoom(SocketRooms.driver(driverId), SocketEvents.RIDE_UPDATED, await rides.toView(ride, { userId: driverId, role: 'DRIVER' }));
    }
  });

  // A phone that reconnects (bad network, app reopened) goes back into its ride room.
  realtime.onConnectJoin(async (user) => {
    const rooms: string[] = [];
    for (const role of ['RIDER', 'DRIVER'] as const) {
      if (!user.roles.includes(role)) continue;
      for (const active of await rides.getActiveAll({ userId: user.id, role })) {
        if (active.driver) rooms.push(SocketRooms.ride(active.id));
      }
    }
    return rooms;
  });
}
