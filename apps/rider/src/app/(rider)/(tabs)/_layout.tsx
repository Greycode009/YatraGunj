/** The passenger's bottom tabs: Book · Trips · Account. */
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { tabIcon, tabScreenOptions } from '@autoride/mobile-ui';

export default function RiderTabs() {
  const { t } = useTranslation();
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="home" options={{ title: t('menu.book'), headerShown: false, tabBarIcon: tabIcon('rickshaw') }} />
      <Tabs.Screen name="history" options={{ title: t('menu.trips'), headerTitle: t('history.title'), tabBarIcon: tabIcon('history') }} />
      <Tabs.Screen name="settings" options={{ title: t('menu.account'), tabBarIcon: tabIcon('account-circle-outline') }} />
    </Tabs>
  );
}
