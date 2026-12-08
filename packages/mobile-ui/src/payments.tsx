/**
 * Payment bits shared by the apps:
 *   <PaymentChooser value="CASH" onChange={…} />   Cash / eSewa / Khalti
 *   openCheckout(url)                              opens our payment page in the browser
 *   methodLabel(t, 'ESEWA')                        "eSewa" / "इसेवा"
 */
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import type { PaymentMethod } from '@autoride/types';
import { colors } from './theme';
import { Icon, type IconName } from './ui';

const OPTIONS: Array<{ method: PaymentMethod; icon: IconName; color: string }> = [
  { method: 'CASH', icon: 'cash', color: colors.primary },
  { method: 'ESEWA', icon: 'wallet', color: '#41A124' }, // eSewa green
  { method: 'KHALTI', icon: 'wallet-outline', color: '#5C2D91' }, // Khalti purple
];

export function methodLabel(t: TFunction, method: PaymentMethod): string {
  return t(method === 'CASH' ? 'payment.cash' : method === 'ESEWA' ? 'payment.esewa' : 'payment.khalti');
}

/** Opens the payment page (eSewa/Khalti happen in the browser, then "Back to AutoRide"). */
export function openCheckout(url: string): void {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else void Linking.openURL(url);
}

export function PaymentChooser({ value, onChange, disabled }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 13, fontWeight: '500', color: colors.muted }}>{t('payment.chooseHint')}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {OPTIONS.map((o) => {
          const on = value === o.method;
          return (
            <Pressable
              key={o.method}
              disabled={disabled}
              onPress={() => onChange(o.method)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: Boolean(disabled) }}
              style={{
                flex: 1,
                alignItems: 'center',
                gap: 4,
                paddingVertical: 10,
                borderRadius: 14,
                borderWidth: 2,
                borderColor: on ? o.color : colors.border,
                backgroundColor: on ? `${o.color}14` : colors.card,
                opacity: disabled ? 0.5 : 1,
              }}
            >
              <Icon name={o.icon} size={22} color={on ? o.color : colors.muted} />
              <Text style={{ fontSize: 14, fontWeight: '500', color: on ? o.color : colors.text }}>{methodLabel(t, o.method)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
