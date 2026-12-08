/**
 * Login state for the whole app, shared with React Context (like in a web React app).
 *
 *   const { status, user, signIn, signOut } = useAuth();
 *   status: 'loading' (checking saved login) | 'signedOut' | 'signedIn'
 */
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@autoride/api-client';
import type { AuthUser } from '@autoride/types';
import { api, hasStoredSession, onSessionExpired } from './api';
import { unregisterPush } from './push';
import { stopTracking } from './location';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  signIn: (user: AuthUser) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  // On app start: is there a saved login? Check it with the server.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!(await hasStoredSession())) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      try {
        const me = await api.users.me();
        if (!cancelled) {
          setUser(me);
          setStatus('signedIn');
        }
      } catch (err: unknown) {
        // No internet right now -> stay logged in; screens will retry.
        const offline = err instanceof ApiError && (err.code === 'NETWORK_ERROR' || err.code === 'TIMEOUT');
        if (!cancelled) setStatus(offline ? 'signedIn' : 'signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh token expired / session killed on the server -> back to login.
  useEffect(
    () =>
      onSessionExpired(() => {
        queryClient.clear();
        void stopTracking();
        setUser(null);
        setStatus('signedOut');
      }),
    [queryClient],
  );

  const signIn = useCallback((u: AuthUser) => {
    setUser(u);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    await unregisterPush();
    await stopTracking();
    await api.location.goOffline().catch(() => undefined);
    await api.auth.logout();
    queryClient.clear(); // the next person to log in on this phone starts clean
    setUser(null);
    setStatus('signedOut');
  }, [queryClient]);

  const value = useMemo(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
