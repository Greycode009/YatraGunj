/**
 * The ONE api client for the whole app (screens AND the background GPS task).
 * Tokens are kept in SecureStore (encrypted on the phone) — see storage.ts.
 */
import { storage } from './storage';
import { createApiClient, type StoredTokens, type TokenStore } from '@autoride/api-client';

const TOKENS_KEY = 'autoride.tokens';

const secureTokenStore: TokenStore = {
  async get() {
    const raw = await storage.get(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  },
  set: (tokens) => storage.set(TOKENS_KEY, JSON.stringify(tokens)),
  clear: () => storage.remove(TOKENS_KEY),
};

/** Screens register here to hear "you were logged out" (e.g. refresh token expired). */
const sessionExpiredListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

const baseUrl = process.env.EXPO_PUBLIC_API_URL;
if (!baseUrl) {
  // Shows up in the Metro terminal — easy to spot.
  console.warn('EXPO_PUBLIC_API_URL is not set. Copy apps/driver/.env.example to .env');
}

export const api = createApiClient({
  baseUrl: baseUrl ?? 'http://localhost:3000',
  tokens: secureTokenStore,
  timeoutMs: 20_000, // slow networks
  onSessionExpired: () => sessionExpiredListeners.forEach((l) => l()),
});

export const hasStoredSession = async (): Promise<boolean> => (await secureTokenStore.get()) !== null;
