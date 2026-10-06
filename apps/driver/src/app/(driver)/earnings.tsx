/**
 * Earnings: a bar for each of the last 7 days (Nepal dates), totals, and every
 * finished ride below (20 at a time).
 */
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import type { EarningsSummary } from '@autoride/types';
import { Banner, colors, Icon, RideHistoryList, rupees, SectionHeader, shadow, StatTile } from '@autoride/mobile-ui';
import { useEarnings, useRideHistory } from '@/lib/queries';

export default function EarningsScreen() {
  const { t } = useTranslation();
  const earnings = useEarnings();
  const history = useRideHistory();

  const header = (
    <View style={{ gap: 14, marginBottom: 4 }}>
      {earnings.data ? <WeekChart summary={earnings.data} /> : null}
      {earnings.data ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StatTile icon="cash-multiple" label={t('earnings.today')} value={rupees(earnings.data.today.earnings)} />
          <StatTile icon="calendar-week" label={t('earnings.last7')} value={rupees(earnings.data.totalEarnings)} tone={colors.info} />
          <StatTile icon="rickshaw" label={t('driverApp.home.rides')} value={String(earnings.data.totalRides)} tone={colors.accent} />
        </View>
      ) : null}
      <Banner kind="info">{t('earnings.cashNote')}</Banner>
      <SectionHeader title={t('earnings.recent')} />
    </View>
  );

  return (
    <RideHistoryList
      header={header}
      items={history.data?.pages.flatMap((p) => p.items) ?? []}
      loading={history.isLoading}
      hasMore={history.hasNextPage}
      loadingMore={history.isFetchingNextPage}
      onLoadMore={() => void history.fetchNextPage()}
    />
  );
}

/** Simple bar chart with plain Views (no chart library needed). */
function WeekChart({ summary }: { summary: EarningsSummary }) {
  const { t } = useTranslation();
  const max = Math.max(...summary.days.map((d) => d.earnings), 1);
  const BAR_HEIGHT = 120;

  return (
    <View style={[{ backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 12 }, shadow]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="chart-bar" size={20} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 16, fontWeight: '800', color: colors.text }}>{t('earnings.last7')}</Text>
        <Text style={{ fontSize: 20, fontWeight: '900', color: colors.primary }}>{rupees(summary.totalEarnings)}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: BAR_HEIGHT + 40 }}>
        {summary.days.map((day, i) => {
          const isToday = i === summary.days.length - 1;
          const height = day.earnings > 0 ? Math.max(6, (day.earnings / max) * BAR_HEIGHT) : 3;
          return (
            <View key={day.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              {day.earnings > 0 && (
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.muted }} numberOfLines={1}>
                  {Math.round(day.earnings / 100)}
                </Text>
              )}
              <View style={{ width: '100%', height, borderRadius: 6, backgroundColor: isToday ? colors.primary : colors.primaryLight }} />
              <Text style={{ fontSize: 12, fontWeight: isToday ? '900' : '700', color: isToday ? colors.primary : colors.muted }}>
                {isToday ? t('earnings.today') : String(Number(day.date.slice(8)))}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
