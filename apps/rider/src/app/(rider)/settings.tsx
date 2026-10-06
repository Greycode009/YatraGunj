/** Settings: emergency contact, language (Nepali / English) and logout. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Language } from '@autoride/types';
import { Banner, BigButton, Body, Card, errorMessage, Screen, TextField } from '@autoride/mobile-ui';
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
    // Saved on the server too, so SMS codes come in this language.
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

      <EmergencyContactCard />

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
      <Body>{t('safety.emergencyContact')}</Body>
      <Body muted>{t('safety.emergencyHint')}</Body>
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
