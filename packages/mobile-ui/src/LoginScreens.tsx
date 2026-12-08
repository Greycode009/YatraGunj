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
import { colors, tabular, weight } from './theme';
import { BigButton, Body, Icon, Screen, TextField, Title } from './ui';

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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, padding: 24, paddingTop: 48, gap: 24 }}>
          <View style={{ gap: 8 }}>
            <BrandLogo size={56} style={{ marginBottom: 16 }} />
            <Text accessibilityRole="header" accessibilityLabel={props.title} style={{ color: colors.text, fontSize: 28, fontWeight: weight.semibold }}>
              {t('common.appName')}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 17, lineHeight: 24 }}>{props.subtitle}</Text>
          </View>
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
          <View style={{ flex: 1 }} />
          <Pressable onPress={props.onToggleLanguage} accessibilityRole="button" style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, padding: 12 }}>
            <Icon name="translate" size={18} color={colors.subtle} />
            <Text style={{ fontSize: 15, color: colors.muted }}>{props.languageLabel}</Text>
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
        style={[{ fontSize: 30, letterSpacing: 10, textAlign: 'center' }, tabular]}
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
