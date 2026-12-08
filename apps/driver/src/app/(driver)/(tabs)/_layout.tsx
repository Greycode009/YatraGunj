/**
 * The rider's bottom tabs: Drive · Earnings · Wallet · Account.
 * Until the rider is approved there is nothing to earn yet, so only Drive
 * (the registration steps) and Account are shown.
 */
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { tabIcon, tabScreenOptions } from '@autoride/mobile-ui';
import { useDriverMe } from '@/lib/queries';

export default function DriverTabs() {
  const { t } = useTranslation();
  const me = useDriverMe();
  const approved = me.data?.verificationStatus === 'APPROVED';

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="home" options={{ title: t('menu.drive'), headerShown: false, tabBarIcon: tabIcon('rickshaw') }} />
      <Tabs.Screen name="earnings" options={{ title: t('menu.earnings'), href: approved ? undefined : null, tabBarIcon: tabIcon('chart-bar') }} />
      <Tabs.Screen name="wallet" options={{ title: t('menu.wallet'), href: approved ? undefined : null, tabBarIcon: tabIcon('wallet-outline') }} />
      <Tabs.Screen name="settings" options={{ title: t('menu.account'), tabBarIcon: tabIcon('account-circle-outline') }} />
    </Tabs>
  );
}
