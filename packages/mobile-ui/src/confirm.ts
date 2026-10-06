/**
 * "Are you sure?" dialog that works everywhere:
 * the native dialog on phones, the browser's confirm() in the web preview
 * (React Native's Alert does nothing on web).
 *
 *   confirmAction({ title: t('…'), yes: t('…'), no: t('…'), onYes: () => endTrip() });
 */
import { Alert, Platform } from 'react-native';

export function confirmAction(options: { title: string; yes: string; no: string; onYes: () => void }): void {
  if (Platform.OS === 'web') {
    if (window.confirm(options.title)) options.onYes();
    return;
  }
  Alert.alert(options.title, undefined, [
    { text: options.no, style: 'cancel' },
    { text: options.yes, onPress: options.onYes },
  ]);
}
