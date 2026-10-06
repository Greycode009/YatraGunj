import type { TFunction } from 'i18next';
import { ApiError } from '@autoride/api-client';

/** Any error -> readable message in the current language. */
export function errorMessage(t: TFunction, err: unknown): string {
  if (err instanceof ApiError) {
    for (const key of [`clientErrors.${err.code}`, `errors.${err.code}`]) {
      const translated = t(key, { defaultValue: '' });
      if (translated) return translated;
    }
    return err.message;
  }
  return t('errors.INTERNAL_ERROR');
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString();
}

/** Paisa -> "Rs 1,250" (money is always stored in paisa). */
export function rupees(paisa: number | null | undefined): string {
  if (paisa === null || paisa === undefined) return '—';
  return `Rs ${Math.round(paisa / 100).toLocaleString('en-IN')}`;
}

export function km(meters: number | null | undefined): string {
  return meters === null || meters === undefined ? '—' : `${(meters / 1000).toFixed(1)} km`;
}

/** "Mon 4" style label for a YYYY-MM-DD date (used under chart bars). */
export function shortDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
}
