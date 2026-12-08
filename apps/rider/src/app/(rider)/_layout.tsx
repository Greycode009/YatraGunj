/** Everything in (rider) needs a login. "(rider)" is a route group: it isn't part of the URL. */
import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Loading, stackScreenOptions } from '@autoride/mobile-ui';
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
    <Stack screenOptions={stackScreenOptions}>
      {/* Book, Trips and Account live in the bottom tabs. */}
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="ride/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="receipt/[id]" options={{ title: t('receipt.title') }} />
      <Stack.Screen name="support" options={{ title: t('support.title') }} />
    </Stack>
  );
}
