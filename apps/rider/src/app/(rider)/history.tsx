/** "My rides": finished and cancelled trips, newest first. Tap a ride for its receipt; "Report a problem" opens a form. */
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ComplaintCategory, PASSENGER_COMPLAINT_CATEGORIES, type RideHistoryItem } from '@autoride/types';
import { errorMessage, ReportSheet, RideHistoryList } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useRideHistory } from '@/lib/queries';

export default function HistoryScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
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
      await api.support.report({ rideId: reporting.id, ...input });
      setSent(true);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tickets });
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <RideHistoryList
        items={history.data?.pages.flatMap((p) => p.items) ?? []}
        loading={history.isLoading}
        hasMore={history.hasNextPage}
        loadingMore={history.isFetchingNextPage}
        onLoadMore={() => void history.fetchNextPage()}
        onPressItem={(item) => item.status === 'COMPLETED' && router.push(`/receipt/${item.id}`)}
        onReport={(item) => {
          setSent(false);
          setError(null);
          setReporting(item);
        }}
      />
      <ReportSheet
        visible={reporting !== null}
        categories={PASSENGER_COMPLAINT_CATEGORIES}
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
