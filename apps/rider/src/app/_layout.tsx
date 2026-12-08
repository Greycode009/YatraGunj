/**
 * Root of the rider app. Sets up translations, server-data cache, login state,
 * the live connection, and the navigation stack.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppIntro, colors, ConfirmHost, Loading, stackScreenOptions } from '@autoride/mobile-ui';
import { AuthProvider } from '@/lib/auth';
import { initI18n } from '@/lib/i18n';
import { RealtimeProvider } from '@/lib/realtime';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 2, staleTime: 15_000 },
    mutations: { retry: 0 },
  },
});

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  // The opening animation plays once per launch, over whatever screen loads underneath.
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    initI18n().finally(() => {
      setReady(true);
      void SplashScreen.hideAsync();
    });
  }, []);

  if (!ready) return <Loading />;

  return (
    <SafeAreaProvider>
      {intro && <Intro onDone={() => setIntro(false)} />}
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RealtimeProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={stackScreenOptions}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ headerShown: false }} />
              <Stack.Screen name="verify" options={{ title: '' }} />
              <Stack.Screen name="(rider)" options={{ headerShown: false }} />
            </Stack>
            <ConfirmHost />
          </RealtimeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Intro({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  return <AppIntro background={colors.primary} tagline={t('riderApp.loginSubtitle')} onDone={onDone} />;
}
