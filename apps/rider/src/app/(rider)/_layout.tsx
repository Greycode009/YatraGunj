/** Everything in (rider) needs a login. "(rider)" is a route group: it isn't part of the URL. */
import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, Loading } from '@autoride/mobile-ui';
import { useAuth } from '@/lib/auth';
import { registerForPush, usePushTaps } from '@/lib/push';

export default function RiderLayout() {
  const { t } = useTranslation();
  const { status } = useAuth();
  usePushTaps();
  useEffect(() => {
    if (status === 'signedIn') void registerForPush();
  }, [status]);

  if (status === 'loading') return <Loading />;
  if (status === 'signedOut') return <Redirect href="/login" />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '700', fontSize: 20 },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="home" options={{ headerShown: false }} />
      <Stack.Screen name="ride/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: t('driverApp.settings.title') }} />
      <Stack.Screen name="history" options={{ title: t('history.title') }} />
      <Stack.Screen name="receipt/[id]" options={{ title: t('receipt.title') }} />
      <Stack.Screen name="support" options={{ title: t('support.title') }} />
    </Stack>
  );
}
