/**
 * Root of the app (like App.tsx in a web React project). Expo Router turns every
 * file in src/app/ into a screen:  src/app/login.tsx -> "/login".
 *
 * Here we set up things every screen needs: translations, server-data cache,
 * login state, and the navigation stack (screens slide in on top of each other).
 */
import '@/lib/location'; // defines the background GPS task at startup (must be top-level)

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, Loading } from '@autoride/mobile-ui';
import { AuthProvider } from '@/lib/auth';
import { initI18n } from '@/lib/i18n';
import { RealtimeProvider } from '@/lib/realtime';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 2, staleTime: 30_000 },
    mutations: { retry: 0 },
  },
});

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initI18n().finally(() => {
      setReady(true);
      void SplashScreen.hideAsync();
    });
  }, []);

  if (!ready) return <Loading />;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RealtimeProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.primary },
                headerTintColor: colors.white,
                headerTitleStyle: { fontWeight: '700', fontSize: 20 },
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ headerShown: false }} />
              <Stack.Screen name="verify" options={{ title: '' }} />
              <Stack.Screen name="(driver)" options={{ headerShown: false }} />
            </Stack>
          </RealtimeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
