/** Settings: help & support, language (Nepali / English) and logout. */
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';
import type { Language } from '@autoride/types';
import { Avatar, BigButton, Body, Card, CardHeader, Chip, colors, LinkRow, Screen, SegmentedControl, WEBSITE_URL } from '@autoride/mobile-ui';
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
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar name={user.name} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }} numberOfLines={1}>
              {user.name ?? user.phone}
            </Text>
            <Text style={{ fontSize: 14, color: colors.muted }} numberOfLines={1}>
              {user.phone}
            </Text>
          </View>
          <Chip icon="rickshaw" label={t('common.riderRole')} tone="yellow" />
        </Card>
      )}

      <Body muted>{t('common.account')}</Body>
      <Card>
        <CardHeader icon="translate" title={t('driverApp.settings.language')} />
        <SegmentedControl
          value={language}
          options={[
            { value: 'ne', label: 'नेपाली' },
            { value: 'en', label: 'English' },
          ]}
          onChange={(lang) => void choose(lang)}
        />
      </Card>

      <Body muted>{t('common.helpSection')}</Body>
      <Card>
        <LinkRow icon="headset" title={t('support.title')} subtitle={t('support.myReports')} onPress={() => router.push('/support')} />
        <LinkRow icon="shield-lock-outline" title={t('common.privacy')} onPress={() => void Linking.openURL(`${WEBSITE_URL}/privacy.html`)} />
        <LinkRow icon="file-document-outline" title={t('common.terms')} onPress={() => void Linking.openURL(`${WEBSITE_URL}/terms.html`)} />
        <LinkRow icon="account-remove-outline" title={t('common.deleteAccount')} subtitle={t('common.deleteAccountHint')} tone={colors.danger} onPress={() => void Linking.openURL(`${WEBSITE_URL}/delete-account.html`)} />
      </Card>

      <BigButton
        variant="secondary"
        icon="logout"
        label={t('driverApp.settings.logout')}
        loading={loggingOut}
        onPress={async () => {
          setLoggingOut(true);
          await signOut();
          router.replace('/login');
        }}
        style={{ marginTop: 8 }}
      />
    </Screen>
  );
}
