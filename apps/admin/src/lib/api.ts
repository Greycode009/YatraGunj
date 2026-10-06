/**
 * API client for the admin panel. Same shared client as the driver app; tokens
 * are kept in localStorage here (the phone app uses encrypted SecureStore).
 */
import { createApiClient, type StoredTokens, type TokenStore } from '@autoride/api-client';

const TOKENS_KEY = 'autoride.admin.tokens';

const localTokenStore: TokenStore = {
  async get() {
    const raw = localStorage.getItem(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  },
  async set(tokens) {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  },
  async clear() {
    localStorage.removeItem(TOKENS_KEY);
  },
};

const sessionExpiredListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3000',
  tokens: localTokenStore,
  onSessionExpired: () => sessionExpiredListeners.forEach((l) => l()),
});

export const hasStoredSession = async (): Promise<boolean> => (await localTokenStore.get()) !== null;
