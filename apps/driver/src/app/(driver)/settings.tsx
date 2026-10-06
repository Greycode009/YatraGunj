/** Settings: language (Nepali / English) and logout. */
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Language } from '@autoride/types';
import { BigButton, Body, Card, Screen } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { currentLanguage, setLanguage } from '@/lib/i18n';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { user, signOut } = useAuth();
  const [language, setLang] = useState<Language>(currentLanguage());
  const [loggingOut, setLoggingOut] = useState(false);

  async function choose(lang: Language) {
    setLang(lang);
    await setLanguage(lang);
    // Also save on the server, so SMS codes come in this language.
    await api.users.updateMe({ language: lang }).catch(() => undefined);
  }

  return (
    <Screen>
      {user && (
        <Card>
          <Body>{user.name ?? '—'}</Body>
          <Body muted>{user.phone}</Body>
        </Card>
      )}

      <Body>{t('driverApp.settings.language')}</Body>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <BigButton style={{ flex: 1 }} label="नेपाली" variant={language === 'ne' ? 'primary' : 'secondary'} onPress={() => void choose('ne')} />
        <BigButton style={{ flex: 1 }} label="English" variant={language === 'en' ? 'primary' : 'secondary'} onPress={() => void choose('en')} />
      </View>

      <BigButton
        variant="danger"
        label={t('driverApp.settings.logout')}
        loading={loggingOut}
        onPress={async () => {
          setLoggingOut(true);
          await signOut();
          router.replace('/login');
        }}
        style={{ marginTop: 24 }}
      />
    </Screen>
  );
}
