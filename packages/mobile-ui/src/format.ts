/** Display helpers. Money is stored in paisa; we show whole rupees. */
import { nearestPlace, type RidePlace } from '@autoride/types';

/**
 * A readable name for a pin: the rider's landmark if they typed one, otherwise
 * "Near Dhamboji Chowk" (nearest well-known spot), otherwise "Pinned location".
 */
export function describePlace(place: RidePlace, language: 'ne' | 'en'): { title: string; near: string | null } {
  const near = nearestPlace(place);
  const nearText = near
    ? language === 'ne'
      ? `${near.place.ne} नजिक`
      : `Near ${near.place.en}`
    : null;
  if (place.landmark) return { title: place.landmark, near: nearText };
  return { title: nearText ?? (language === 'ne' ? 'नक्सामा छानिएको ठाउँ' : 'Pinned location'), near: null };
}

export function rupees(paisa: number | null | undefined): string {
  const value = paisa ?? 0;
  // Fares are whole rupees; wallet fees and splits can have paisa, so show those exactly.
  return `Rs ${value % 100 === 0 ? value / 100 : (value / 100).toFixed(2)}`;
}

export function distance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined) return '—';
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function minutes(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—';
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/** Simple unique-enough id for Idempotency-Key headers. */
export function randomId(): string {
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-${hex()}-${hex()}${hex()}${hex()}`;
}

/** The public website (privacy policy, terms, account deletion). Override with EXPO_PUBLIC_WEBSITE_URL. */
export const WEBSITE_URL = (process.env.EXPO_PUBLIC_WEBSITE_URL ?? 'https://yatragunj-web.onrender.com').replace(/\/$/, '');
