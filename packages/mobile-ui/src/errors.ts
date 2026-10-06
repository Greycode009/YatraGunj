/** Turn any error into a message the user can read, in their language. */
import type { TFunction } from 'i18next';

interface ErrorWithCode {
  code: string;
  message: string;
}

function hasCode(err: unknown): err is ErrorWithCode {
  return typeof err === 'object' && err !== null && typeof (err as { code?: unknown }).code === 'string';
}

export function errorMessage(t: TFunction, err: unknown): string {
  if (hasCode(err)) {
    for (const key of [`clientErrors.${err.code}`, `errors.${err.code}`]) {
      const translated = t(key, { defaultValue: '' });
      if (translated) return translated;
    }
    return err.message;
  }
  return t('errors.INTERNAL_ERROR');
}

export function isErrorCode(err: unknown, code: string): boolean {
  return hasCode(err) && err.code === code;
}
