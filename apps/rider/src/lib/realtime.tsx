/**
 * The live connection to the server (Socket.IO), opened once after login and
 * shared with every screen through React Context.
 *
 *   useRealtimeEvent('ride:request', (request) => { ... });
 */
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import type { RealtimeClient, ServerEvents } from '@autoride/api-client';
import { api } from './api';
import { useAuth } from './auth';

const RealtimeContext = createContext<RealtimeClient | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [client, setClient] = useState<RealtimeClient | null>(null);

  useEffect(() => {
    if (status !== 'signedIn') return;
    const live = api.connectRealtime();
    setClient(live);
    return () => {
      live.close();
      setClient(null);
    };
  }, [status]);

  return <RealtimeContext.Provider value={client}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeClient | null {
  return useContext(RealtimeContext);
}

/** Run `handler` for every `event` while the component is on screen. */
export function useRealtimeEvent<E extends keyof ServerEvents>(event: E, handler: (payload: ServerEvents[E]) => void): void {
  const client = useRealtime();
  // Keep the latest handler without re-subscribing on every render.
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!client) return;
    return client.on(event, (payload) => handlerRef.current(payload));
  }, [client, event]);
}

/** Run `handler` every time the connection (re)connects — re-fetch what we may have missed. */
export function useOnReconnect(handler: () => void): void {
  const client = useRealtime();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    if (!client) return;
    return client.onConnect(() => handlerRef.current());
  }, [client]);
}

/** Current time, updated every `intervalMs` (for countdowns). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
