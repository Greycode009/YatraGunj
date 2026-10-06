import type { Language } from '@autoride/types';
import { en, type TranslationResources } from './locales/en';
import { ne } from './locales/ne';

export { en, ne };
export type { TranslationResources };

/** Nepali is the default language across all apps. */
export const DEFAULT_LANGUAGE: Language = 'ne';

/** Resource bundle in the shape i18next expects: { lng: { translation } }. */
export const resources: Record<Language, { translation: TranslationResources }> = {
  ne: { translation: ne },
  en: { translation: en },
};

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Every valid translation key, e.g. "auth.sendOtp" — lets apps get compile-time key checks. */
export type TranslationKey = Leaves<TranslationResources>;

/**
 * Minimal dependency-free translator (used by the API for SMS text and as a
 * fallback). Apps use i18next with `resources` above.
 */
export function translate(
  language: Language,
  key: TranslationKey,
  params: Record<string, string | number> = {},
): string {
  const lookup = (bundle: TranslationResources): string | undefined => {
    let node: unknown = bundle;
    for (const part of key.split('.')) {
      if (typeof node !== 'object' || node === null) return undefined;
      node = (node as Record<string, unknown>)[part];
    }
    return typeof node === 'string' ? node : undefined;
  };
  const template = lookup(resources[language].translation) ?? lookup(en) ?? key;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
    params[name] !== undefined ? String(params[name]) : `{{${name}}}`,
  );
}
