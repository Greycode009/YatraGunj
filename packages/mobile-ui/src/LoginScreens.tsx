/**
 * Phone + SMS-code login screens, shared by both apps. They only draw the UI;
 * each app passes in what to do (send code, verify, go back).
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from './errors';
import { BrandLogo } from './intro';
import { colors } from './theme';
import { BigButton, Body, Screen, TextField, Title } from './ui';

export function PhoneLoginScreen(props: {
  title: string;
  subtitle: string;
  onSendCode: (phone: string) => Promise<void>;
  /** Switch language button (label shows the OTHER language). */
  languageLabel: string;
  onToggleLanguage: () => void;
}) {
  const { t } = useTranslation();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      await props.onSendCode(phone);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.primary }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ padding: 24, paddingTop: 48, gap: 8 }}>
          <BrandLogo size={72} style={{ marginBottom: 6 }} />
          <Text style={{ color: colors.white, fontSize: 32, fontWeight: '800' }}>{t('common.appName')}</Text>
          <Text style={{ color: colors.white, fontSize: 18 }}>{props.subtitle}</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 20 }}>
          <Title>{props.title}</Title>
          <TextField
            label={t('auth.enterPhone')}
            placeholder={t('auth.phonePlaceholder')}
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={(v) => setPhone(v.replace(/\D/g, ''))}
            error={error}
            autoFocus
          />
          <BigButton label={t('auth.sendOtp')} onPress={() => void submit()} loading={loading} disabled={!/^9[78]\d{8}$/.test(phone)} />
          <Pressable onPress={props.onToggleLanguage} style={{ alignSelf: 'center', padding: 12 }}>
            <Body muted>{props.languageLabel}</Body>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const RESEND_SECONDS = 30;

export function OtpScreen(props: {
  phone: string;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
  onChangeNumber: () => void;
}) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  async function verify(value: string) {
    setLoading(true);
    setError(null);
    try {
      await props.onVerify(value);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
      setCode('');
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError(null);
    try {
      await props.onResend();
      setSecondsLeft(RESEND_SECONDS);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    }
  }

  return (
    <Screen>
      <Title>{t('auth.verify')}</Title>
      <Body muted>{t('auth.enterOtp', { phone: `+977 ${props.phone}` })}</Body>
      <TextField
        label=""
        keyboardType="number-pad"
        maxLength={6}
        value={code}
        onChangeText={(v) => {
          const digits = v.replace(/\D/g, '');
          setCode(digits);
          if (digits.length === 6) void verify(digits); // auto-submit when complete
        }}
        style={{ fontSize: 32, letterSpacing: 12, textAlign: 'center' }}
        error={error}
        autoFocus
      />
      <BigButton label={t('auth.verify')} onPress={() => void verify(code)} loading={loading} disabled={code.length !== 6} />
      {secondsLeft > 0 ? (
        <Body muted center>
          {t('auth.resendIn', { seconds: secondsLeft })}
        </Body>
      ) : (
        <Pressable onPress={() => void resend()} style={{ padding: 12, alignSelf: 'center' }}>
          <Body>{t('auth.resend')}</Body>
        </Pressable>
      )}
      <Pressable onPress={props.onChangeNumber} style={{ padding: 8, alignSelf: 'center' }}>
        <Body muted>{t('driverApp.changeNumber')}</Body>
      </Pressable>
    </Screen>
  );
}
