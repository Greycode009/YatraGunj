/** Geographic point in WGS84. */
export interface LatLng {
  lat: number;
  lng: number;
}

/** All money is integer paisa (1 NPR = 100 paisa) to avoid floating point errors. */
export type Paisa = number;

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}

/** Socket.IO room names — shared so clients and server never drift. */
export const SocketRooms = {
  ride: (rideId: string): string => `ride:${rideId}`,
  driver: (driverId: string): string => `driver:${driverId}`,
  rider: (riderId: string): string => `rider:${riderId}`,
} as const;
