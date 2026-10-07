/**
 * Push notifications (Expo) for the rider app.
 *
 * - Works in a development or store build (the APK). Expo Go (SDK 53+) has no
 *   remote push support and throws if asked, and web has none either — in both
 *   we skip everything; the app works fine without pushes.
 * - Needs an EAS project id (run `npx eas init` once in this folder); without
 *   one we skip quietly.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { PushData } from '@autoride/types';
import { api } from './api';

/** Which app this is, for the server: DRIVER = rider app. */
const APP = 'DRIVER' as const;
// 'storeClient' = running inside Expo Go.
const inExpoGo = Constants.executionEnvironment === 'storeClient';
const supported = Platform.OS !== 'web' && !inExpoGo;
if (inExpoGo) console.info('Push notifications are off in Expo Go — build the APK to test them.');

if (supported) {
  // While the app is open, still show the banner (e.g. a request while looking at another screen).
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

let registeredToken: string | null = null;

/** Ask permission, get this phone's push token and tell the server. Safe to call on every app start. */
export async function registerForPush(): Promise<void> {
  try {
    if (!supported || !Device.isDevice) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Yatragunj',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return;

    const fromConfig: unknown = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (typeof fromConfig !== 'string') {
      console.info('Push: no EAS project id yet (run `npx eas init`), skipping.');
      return;
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: fromConfig });
    await api.users.registerDevice({ token, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID', app: APP });
    registeredToken = token;
  } catch (err: unknown) {
    console.info('Push notifications not available here (Expo Go?):', err);
  }
}

/** On logout: this phone stops getting this person's notifications. */
export async function unregisterPush(): Promise<void> {
  if (!registeredToken) return;
  await api.users.unregisterDevice(registeredToken).catch(() => undefined);
  registeredToken = null;
}

/** Tapping a notification opens the right screen (also when it started the app). */
export function usePushTaps(): void {
  useEffect(() => {
    if (!supported) return;
    const open = (raw: unknown) => {
      const data = (raw ?? {}) as Partial<PushData>;
      // Requests, rides and account news all live on the home screen.
      if (data.type === 'support') router.push('/support');
      else if (data.type) router.replace('/home');
    };
    void Notifications.getLastNotificationResponseAsync().then((r) => r && open(r.notification.request.content.data));
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data));
    return () => sub.remove();
  }, []);
}
