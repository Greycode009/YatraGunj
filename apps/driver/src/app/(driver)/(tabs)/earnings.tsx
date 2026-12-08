/**
 * Earnings: a bar for each of the last 7 days (Nepal dates), totals, and every
 * finished ride below (20 at a time). Each ride has "Report a problem".
 */
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { type ComplaintCategory, type EarningsSummary, RIDER_COMPLAINT_CATEGORIES, type RideHistoryItem } from '@autoride/types';
import { Banner, colors, errorMessage, ReportSheet, RideHistoryList, rupees, SectionHeader, StatRow, StatTile, tabular } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useEarnings, useRideHistory } from '@/lib/queries';

export default function EarningsScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const earnings = useEarnings();
  const history = useRideHistory();
  const [reporting, setReporting] = useState<RideHistoryItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function report(input: { category: ComplaintCategory; description: string }) {
    if (!reporting) return;
    setBusy(true);
    setError(null);
    try {
      await api.support.report({ rideId: reporting.id, ...input }, 'driver');
      setSent(true);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tickets });
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <View style={{ gap: 16, marginBottom: 4 }}>
      {earnings.data ? (
        <StatRow>
          <StatTile label={t('earnings.today')} value={rupees(earnings.data.today.earnings)} emphasis />
          <StatTile label={t('earnings.last7')} value={rupees(earnings.data.totalEarnings)} />
          <StatTile label={t('driverApp.home.rides')} value={String(earnings.data.totalRides)} />
        </StatRow>
      ) : null}
      {earnings.data ? <WeekChart summary={earnings.data} /> : null}
      <Banner kind="info">{t('earnings.cashNote')}</Banner>
      <SectionHeader title={t('earnings.recent')} />
    </View>
  );

  return (
    <>
      <RideHistoryList
        header={header}
        items={history.data?.pages.flatMap((p) => p.items) ?? []}
        loading={history.isLoading}
        hasMore={history.hasNextPage}
        loadingMore={history.isFetchingNextPage}
        onLoadMore={() => void history.fetchNextPage()}
        onReport={(item) => {
          setSent(false);
          setError(null);
          setReporting(item);
        }}
      />
      <ReportSheet
        visible={reporting !== null}
        categories={RIDER_COMPLAINT_CATEGORIES}
        busy={busy}
        sent={sent}
        error={error}
        onSubmit={(input) => void report(input)}
        onClose={() => {
          setReporting(null);
          if (sent) router.push('/support');
        }}
      />
    </>
  );
}

/** Simple bar chart with plain Views (no chart library needed). Today is green, other days grey. */
function WeekChart({ summary }: { summary: EarningsSummary }) {
  const { t } = useTranslation();
  const max = Math.max(...summary.days.map((d) => d.earnings), 1);
  const BAR_HEIGHT = 120;

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 16 }}>
      <Text style={{ fontSize: 15, color: colors.subtle }}>{t('earnings.last7')}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: BAR_HEIGHT + 40 }}>
        {summary.days.map((day, i) => {
          const isToday = i === summary.days.length - 1;
          const height = day.earnings > 0 ? Math.max(4, (day.earnings / max) * BAR_HEIGHT) : 2;
          return (
            <View key={day.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              {day.earnings > 0 && (
                <Text style={[{ fontSize: 11, color: isToday ? colors.primary : colors.subtle }, tabular]} numberOfLines={1}>
                  {Math.round(day.earnings / 100)}
                </Text>
              )}
              <View style={{ width: '100%', height, borderRadius: 4, backgroundColor: isToday ? colors.primary : '#D9DAD5' }} />
              <Text style={[{ fontSize: 12, fontWeight: isToday ? '600' : '400', color: isToday ? colors.text : colors.subtle }, tabular]}>
                {isToday ? t('earnings.today') : String(Number(day.date.slice(8)))}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
