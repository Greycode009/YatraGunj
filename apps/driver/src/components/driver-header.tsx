/**
 * Top of the rider's home: the app mark, who I am and my auto's plate.
 * Wallet, earnings and settings are in the bottom tabs.
 */
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DriverMeView } from '@autoride/types';
import { BrandLogo, colors, PlateTag, weight } from '@autoride/mobile-ui';

export function DriverHeader({ driver }: { driver: DriverMeView }) {
  const { t } = useTranslation();

  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 }}>
        <BrandLogo size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 19, fontWeight: weight.semibold, color: colors.text }} numberOfLines={1}>
            {driver.name ?? t('common.appName')}
          </Text>
          {driver.vehicle && <PlateTag plate={driver.vehicle.plateNumber} />}
        </View>
      </View>
    </SafeAreaView>
  );
}
