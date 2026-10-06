/**
 * Live updates from the server (Socket.IO), shared by both phone apps.
 *
 *   const live = connectRealtime({ baseUrl, tokens, http });
 *   const off = live.on('ride:bid', (bid) => ...);   // typed payloads
 *   off();            // stop listening
 *   live.close();     // disconnect (e.g. on logout)
 *
 * Handles flaky mobile networks: reconnects by itself, and if the access token
 * expired while offline it refreshes the token and reconnects.
 */
import type {
  DriverLocationUpdate,
  RideBidView,
  RideRequestForDriver,
  RideView,
} from '@autoride/types';
import { io, type Socket } from 'socket.io-client';
import type { HttpClient, TokenStore } from './http';

/** Every event the server can send, with its payload type. */
export interface ServerEvents {
  'ride:request': RideRequestForDriver;
  'ride:request-closed': { rideId: string };
  'ride:bid': RideBidView;
  'ride:updated': RideView;
  'ride:driver-location': DriverLocationUpdate;
}

export interface RealtimeClient {
  on<E extends keyof ServerEvents>(event: E, handler: (payload: ServerEvents[E]) => void): () => void;
  /** Called on every (re)connect — a good moment to re-fetch state you may have missed. */
  onConnect(handler: () => void): () => void;
  isConnected(): boolean;
  close(): void;
}

export function connectRealtime(options: { baseUrl: string; tokens: TokenStore; http: HttpClient }): RealtimeClient {
  const socket: Socket = io(options.baseUrl, {
    transports: ['websocket'], // skip long-polling: less data on mobile
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
    // Read the CURRENT token on every (re)connect.
    auth: (cb) => {
      void options.tokens.get().then((t) => cb({ token: t?.accessToken ?? '' }));
    },
  });

  // Token expired while we were offline: refresh it once, then try again.
  socket.on('connect_error', (err: Error) => {
    if (err.message !== 'UNAUTHORIZED') return;
    void options.http.refreshTokens().then((ok) => {
      if (ok) socket.connect();
    });
  });

  return {
    on(event, handler) {
      const listener = handler as (payload: unknown) => void;
      socket.on(event as string, listener);
      return () => {
        socket.off(event as string, listener);
      };
    },
    onConnect(handler) {
      socket.on('connect', handler);
      return () => {
        socket.off('connect', handler);
      };
    },
    isConnected: () => socket.connected,
    close: () => {
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
}
