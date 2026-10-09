/** Settings: emergency contact, saved places, help & support, language (Nepali / English) and logout. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';
import type { Language } from '@autoride/types';
import { Avatar, Banner, BigButton, Body, Card, CardHeader, Chip, colors, describePlace, errorMessage, Icon, LinkRow, Screen, SegmentedControl, TextField, WEBSITE_URL } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { currentLanguage, setLanguage } from '@/lib/i18n';
import { queryKeys, useSavedPlaces } from '@/lib/queries';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { user, signOut } = useAuth();
  const [language, setLang] = useState<Language>(currentLanguage());
  const [loggingOut, setLoggingOut] = useState(false);

  async function choose(lang: Language) {
    setLang(lang);
    await setLanguage(lang);
    // Saved on the server too, so SMS codes come in this language.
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
          <Chip icon="account" label={t('common.passengerRole')} tone="green" />
        </Card>
      )}

      <Body muted>{t('common.safetySection')}</Body>
      <EmergencyContactCard />

      <Body muted>{t('common.account')}</Body>
      <SavedPlacesCard />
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

/** The person who gets an SMS with a live tracking link if the passenger presses SOS. */
function EmergencyContactCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const saved = useQuery({ queryKey: ['rider', 'emergency-contact'], queryFn: async () => (await api.passenger.emergencyContact()).contact });
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Fill the form once the saved contact has loaded.
  useEffect(() => {
    if (saved.data) {
      setName(saved.data.name);
      setPhone(saved.data.phone.replace(/^\+977/, ''));
    }
  }, [saved.data]);

  async function run(action: () => Promise<{ contact: { name: string; phone: string } | null }>) {
    setBusy(true);
    setMessage(null);
    try {
      const { contact } = await action();
      queryClient.setQueryData(['rider', 'emergency-contact'], contact);
      if (!contact) {
        setName('');
        setPhone('');
      }
      setMessage({ kind: 'success', text: t('safety.saved') });
    } catch (err: unknown) {
      setMessage({ kind: 'error', text: errorMessage(t, err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: 12 }}>
      <CardHeader icon="account-heart" title={t('safety.emergencyContact')} subtitle={t('safety.emergencyHint')} tone={colors.danger} />
      <TextField label={t('safety.contactName')} icon="account-heart" value={name} onChangeText={setName} maxLength={60} />
      <TextField label={t('safety.contactPhone')} icon="phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={14} placeholder="98XXXXXXXX" />
      {message && <Banner kind={message.kind}>{message.text}</Banner>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <BigButton
          style={{ flex: 1 }}
          label={t('safety.save')}
          loading={busy}
          disabled={name.trim().length < 2 || phone.trim().length < 10}
          onPress={() => void run(() => api.passenger.setEmergencyContact({ name: name.trim(), phone: phone.trim() }))}
        />
        {saved.data && (
          <BigButton style={{ flex: 1 }} variant="secondary" label={t('safety.remove')} onPress={() => void run(() => api.passenger.removeEmergencyContact())} />
        )}
      </View>
    </Card>
  );
}

/** Home / Work shortcuts. They are SET on the booking screen (pin + "Save as Home"); here you can see and remove them. */
function SavedPlacesCard() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const queryClient = useQueryClient();
  const places = useSavedPlaces();
  const [busy, setBusy] = useState<'HOME' | 'WORK' | null>(null);

  async function remove(kind: 'HOME' | 'WORK') {
    setBusy(kind);
    try {
      await api.passenger.removePlace(kind);
      await queryClient.invalidateQueries({ queryKey: queryKeys.places });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card style={{ gap: 12 }}>
      <CardHeader icon="map-marker-star" title={t('places.saved')} subtitle={t('places.savedHint')} />
      {(['HOME', 'WORK'] as const).map((kind) => {
        const place = places.data?.saved.find((p) => p.kind === kind);
        return (
          <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
            <Icon name={kind === 'HOME' ? 'home' : 'briefcase'} size={24} color={place ? colors.primary : colors.subtle} />
            <View style={{ flex: 1 }}>
              <Body>{t(kind === 'HOME' ? 'places.home' : 'places.work')}</Body>
              <Body muted>{place ? describePlace(place, lang).title : t('places.notSet')}</Body>
            </View>
            {place && <BigButton variant="secondary" label={t('places.remove')} loading={busy === kind} onPress={() => void remove(kind)} style={{ minHeight: 40, paddingHorizontal: 12 }} />}
          </View>
        );
      })}
    </Card>
  );
}
