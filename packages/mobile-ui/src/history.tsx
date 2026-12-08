/**
 * "My rides" list (both apps). The app fetches pages; this only draws them.
 *   <RideHistoryList items={…} hasMore loading onLoadMore={…} onPressItem={…} onReport={…} />
 * `onPressItem` opens a ride (e.g. the receipt); `onReport` shows a "Report a problem" link on each ride.
 */
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, Text, View } from 'react-native';
import type { RideHistoryItem } from '@autoride/types';
import { Avatar, EmptyState, PlaceTimeline } from './design';
import { describePlace, rupees } from './format';
import { Stars } from './rating';
import { colors, tabular, weight } from './theme';
import { BigButton, Icon, Loading } from './ui';

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ne: ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'],
};

/** "4 Oct, 3:45 PM" / "4 अक्टोबर, 3:45 PM" in Nepal time (no Intl needed, works on every phone). */
export function nepalDateTime(iso: string, lang: 'ne' | 'en' = 'en'): string {
  const d = new Date(new Date(iso).getTime() + (5 * 60 + 45) * 60_000);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[lang][d.getUTCMonth()]}, ${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

export function RideHistoryRow({ item, onPress, onReport }: { item: RideHistoryItem; onPress?: (item: RideHistoryItem) => void; onReport?: (item: RideHistoryItem) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const done = item.status === 'COMPLETED';
  const pickup = describePlace({ ...item.pickup, landmark: item.pickupLandmark }, lang);
  const drop = describePlace({ ...item.drop, landmark: item.dropLandmark }, lang);

  return (
    <Pressable
      onPress={onPress ? () => onPress(item) : undefined}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => ({ backgroundColor: pressed ? colors.raised : colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 12 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[{ flex: 1, fontSize: 14, color: colors.subtle }, tabular]}>{nepalDateTime(item.requestedAt, lang)}</Text>
        <Text style={{ fontSize: 13, fontWeight: weight.medium, color: done ? colors.muted : colors.danger }}>{t(`history.status.${item.status}`)}</Text>
      </View>
      <PlaceTimeline pickup={{ title: pickup.title, subtitle: pickup.near ?? undefined }} drop={{ title: drop.title, subtitle: drop.near ?? undefined }} />
      {(item.otherName || done) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
          <Avatar name={item.otherName} size={34} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 15, fontWeight: weight.medium, color: colors.text }} numberOfLines={1}>
              {item.otherName ?? '—'}
            </Text>
            {item.myRating ? <Stars value={item.myRating} size={14} /> : null}
          </View>
          {done && <Text style={[{ fontSize: 20, fontWeight: weight.semibold, color: colors.text }, tabular]}>{rupees(item.fare)}</Text>}
        </View>
      )}
      {(onPress || onReport) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
          {onReport ? (
            <Pressable onPress={() => onReport(item)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="flag-outline" size={16} color={colors.muted} />
              <Text style={{ fontSize: 14, color: colors.muted }}>{t('support.report')}</Text>
            </Pressable>
          ) : (
            <View />
          )}
          {onPress && done ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Text style={{ fontSize: 14, fontWeight: weight.medium, color: colors.primary }}>{t('receipt.view')}</Text>
              <Icon name="chevron-right" size={18} color={colors.primary} />
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

export function RideHistoryList(props: {
  items: RideHistoryItem[];
  loading: boolean;
  hasMore: boolean;
  loadingMore?: boolean;
  onLoadMore: () => void;
  header?: ReactElement | null;
  onPressItem?: (item: RideHistoryItem) => void;
  onReport?: (item: RideHistoryItem) => void;
}) {
  const { t } = useTranslation();
  if (props.loading && props.items.length === 0) return <Loading />;
  return (
    <FlatList
      data={props.items}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => <RideHistoryRow item={item} onPress={props.onPressItem} onReport={props.onReport} />}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      ListHeaderComponent={props.header ?? null}
      ListEmptyComponent={<EmptyState icon="rickshaw" title={t('history.emptyTitle')} hint={t('history.empty')} />}
      ListFooterComponent={
        props.hasMore ? <BigButton variant="secondary" label={t('history.loadMore')} loading={props.loadingMore} onPress={props.onLoadMore} /> : null
      }
    />
  );
}
