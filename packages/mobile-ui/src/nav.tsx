/**
 * Navigation chrome shared by both apps: quiet white headers and a labelled
 * bottom tab bar (icons alone are hard to guess). Pass these as screenOptions.
 */
import { colors } from './theme';
import { Icon, type IconName } from './ui';

export const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.card },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '600', fontSize: 19 },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
} as const;

export const tabScreenOptions = {
  ...stackScreenOptions,
  sceneStyle: { backgroundColor: colors.background },
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.subtle,
  // No fixed height: the navigator adds the phone's bottom inset (gesture bar) itself.
  tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
  tabBarLabelStyle: { fontSize: 13, fontWeight: '500' },
} as const;

/** Icon for a bottom tab: green when that tab is open. */
export function tabIcon(name: IconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={name} size={24} color={focused ? colors.primary : colors.subtle} />;
  };
}
