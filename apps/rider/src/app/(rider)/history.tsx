/** "My rides": finished and cancelled trips, newest first. */
import { RideHistoryList } from '@autoride/mobile-ui';
import { useRideHistory } from '@/lib/queries';

export default function HistoryScreen() {
  const history = useRideHistory();
  return (
    <RideHistoryList
      items={history.data?.pages.flatMap((p) => p.items) ?? []}
      loading={history.isLoading}
      hasMore={history.hasNextPage}
      loadingMore={history.isFetchingNextPage}
      onLoadMore={() => void history.fetchNextPage()}
    />
  );
}
