/** Green header at the top of the driver home: who I am, my auto, my status. */
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DriverMeView } from '@autoride/types';
import { Avatar, BrandLogo, Chip, colors, IconButton } from '@autoride/mobile-ui';

export function DriverHeader({ driver, online }: { driver: DriverMeView; online: boolean | null }) {
  const { t } = useTranslation();
  const firstName = driver.name?.split(' ')[0] ?? '';

  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: colors.primary, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 22, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BrandLogo size={48} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Avatar name={driver.name} size={18} />
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '600' }}>{t('common.appName')}</Text>
            </View>
            <Text style={{ color: colors.white, fontSize: 22, fontWeight: '900' }} numberOfLines={1}>
              {firstName ? t('driverApp.home.greeting', { name: firstName }) : t('common.appName')}
            </Text>
          </View>
          {driver.verificationStatus === 'APPROVED' && (
            <>
              <IconButton icon="wallet-outline" onPress={() => router.push('/wallet')} background="rgba(255,255,255,0.18)" color={colors.white} size={46} />
              <IconButton icon="chart-bar" onPress={() => router.push('/earnings')} background="rgba(255,255,255,0.18)" color={colors.white} size={46} />
            </>
          )}
          <IconButton icon="cog" onPress={() => router.push('/settings')} background="rgba(255,255,255,0.18)" color={colors.white} size={46} />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {driver.vehicle && <Chip icon="rickshaw" label={driver.vehicle.plateNumber} tone="yellow" />}
          {driver.verificationStatus === 'APPROVED' && <Chip icon="check-decagram" label={t('driver.status.APPROVED')} tone="green" />}
          {online !== null && (
            <Chip
              icon={online ? 'access-point' : 'power-sleep'}
              label={online ? t('driverApp.home.online') : t('driverApp.home.offline')}
              tone={online ? 'dark' : 'neutral'}
            />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
