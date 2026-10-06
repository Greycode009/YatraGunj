/**
 * Small key-value storage. On phones: SecureStore (encrypted by Android/iOS).
 * In the browser preview (dev only): localStorage.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const isWeb = Platform.OS === 'web';

export const storage = {
  get: (key: string): Promise<string | null> => (isWeb ? Promise.resolve(localStorage.getItem(key)) : SecureStore.getItemAsync(key)),
  set: (key: string, value: string): Promise<void> =>
    isWeb ? Promise.resolve(localStorage.setItem(key, value)) : SecureStore.setItemAsync(key, value),
  remove: (key: string): Promise<void> => (isWeb ? Promise.resolve(localStorage.removeItem(key)) : SecureStore.deleteItemAsync(key)),
};
