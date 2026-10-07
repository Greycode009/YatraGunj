/**
 * Everything inside the (driver) folder needs a login. The "(driver)" name in
 * brackets is a route GROUP: it shares this layout but doesn't appear in URLs
 * (src/app/(driver)/home.tsx -> "/home").
 */
import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, Loading } from '@autoride/mobile-ui';
import { useAuth } from '@/lib/auth';
import { registerForPush, usePushTaps } from '@/lib/push';

export default function DriverLayout() {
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
      {/* Home draws its own green header (with the settings button). */}
      <Stack.Screen name="home" options={{ headerShown: false }} />
      <Stack.Screen name="register/details" options={{ title: t('driverApp.register.stepDetails') }} />
      <Stack.Screen name="register/vehicle" options={{ title: t('driverApp.register.stepVehicle') }} />
      <Stack.Screen name="register/documents" options={{ title: t('driverApp.register.stepDocuments') }} />
      <Stack.Screen name="settings" options={{ title: t('driverApp.settings.title') }} />
      <Stack.Screen name="earnings" options={{ title: t('earnings.title') }} />
      <Stack.Screen name="wallet" options={{ title: t('wallet.title') }} />
      <Stack.Screen name="support" options={{ title: t('support.title') }} />
    </Stack>
  );
}
