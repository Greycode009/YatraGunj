/**
 * Translations: Nepali by default, English optional. Texts come from the shared
 * @autoride/i18n package (same texts as the rider app and admin panel).
 *
 * In components:  const { t } = useTranslation();  <Text>{t('driverApp.home.goOnline')}</Text>
 */
import { storage } from './storage';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LANGUAGE, resources } from '@autoride/i18n';
import type { Language } from '@autoride/types';

const LANGUAGE_KEY = 'autoride.rider.language';

export async function initI18n(): Promise<void> {
  const saved = (await storage.get(LANGUAGE_KEY)) as Language | null;
  await i18n.use(initReactI18next).init({
    resources,
    lng: saved ?? DEFAULT_LANGUAGE,
    fallbackLng: 'en',
    interpolation: { escapeValue: false }, // React already escapes
  });
}

export async function setLanguage(language: Language): Promise<void> {
  await storage.set(LANGUAGE_KEY, language);
  await i18n.changeLanguage(language);
}

export function currentLanguage(): Language {
  return i18n.language === 'en' ? 'en' : 'ne';
}

export default i18n;
