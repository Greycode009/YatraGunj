/**
 * Nepali / English for the admin panel (texts in packages/i18n, key "adminApp.*").
 * The admin panel starts in English (office use); one click switches to Nepali.
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { resources } from '@autoride/i18n';
import type { Language } from '@autoride/types';

const LANGUAGE_KEY = 'autoride.admin.language';

void i18n.use(initReactI18next).init({
  resources,
  lng: localStorage.getItem(LANGUAGE_KEY) === 'ne' ? 'ne' : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

// Keep <html lang> in step, so the Devanagari font leads in Nepali.
document.documentElement.lang = i18n.language;
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});

export function setLanguage(language: Language): void {
  localStorage.setItem(LANGUAGE_KEY, language);
  void i18n.changeLanguage(language);
}

export default i18n;
