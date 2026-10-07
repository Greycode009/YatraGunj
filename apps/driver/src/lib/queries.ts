/**
 * Server data hooks (TanStack Query). They cache results, retry on bad networks
 * and give you { data, isLoading, error, refetch } — no manual useEffect fetching.
 */
import { type QueryClient, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { type RideView, TERMINAL_RIDE_STATUSES } from '@autoride/types';
import { api } from './api';

export const queryKeys = {
  driverMe: ['driver', 'me'] as const,
  onlineStatus: ['driver', 'online-status'] as const,
  activeRides: ['driver', 'active-rides'] as const,
  todayStats: ['driver', 'today-stats'] as const,
  earnings: ['driver', 'earnings'] as const,
  wallet: ['driver', 'wallet'] as const,
  history: ['driver', 'history'] as const,
  tickets: ['driver', 'tickets'] as const,
  myRating: (rideId: string) => ['driver', 'my-rating', rideId] as const,
};

export function useDriverMe() {
  return useQuery({ queryKey: queryKeys.driverMe, queryFn: () => api.drivers.me() });
}

export function useOnlineStatus(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.onlineStatus,
    queryFn: () => api.location.status(),
    enabled,
    refetchInterval: 30_000,
  });
}

/**
 * The rides I'm doing right now: usually 0 or 1, several when carrying shared
 * passengers. Live updates come over the socket (see applyRideUpdate).
 */
export function useActiveRides(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.activeRides,
    queryFn: async () => (await api.rides.activeAll('driver')).rides,
    enabled,
  });
}

/** Put a changed ride into the live list, or take it out once it's over. */
export function applyRideUpdate(queryClient: QueryClient, ride: RideView): void {
  queryClient.setQueryData<RideView[]>(queryKeys.activeRides, (list = []) => {
    if (TERMINAL_RIDE_STATUSES.includes(ride.status)) return list.filter((r) => r.id !== ride.id);
    return list.some((r) => r.id === ride.id) ? list.map((r) => (r.id === ride.id ? ride : r)) : [...list, ride];
  });
}

export function useTodayStats(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.todayStats, queryFn: () => api.rides.todayStats(), enabled });
}

/** Balance with AutoRide (commission owed / online fares to receive) + history. */
export function useWallet(enabled = true) {
  return useQuery({ queryKey: queryKeys.wallet, queryFn: () => api.payments.wallet(), enabled });
}

/** Last 7 days of earnings (Nepal dates). */
export function useEarnings() {
  return useQuery({ queryKey: queryKeys.earnings, queryFn: () => api.rides.earnings(7) });
}

/** My finished rides as a rider, 20 at a time. */
export function useRideHistory() {
  return useInfiniteQuery({
    queryKey: queryKeys.history,
    queryFn: ({ pageParam }) => api.rides.history('driver', pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** The stars I already gave the passenger for this ride (null = not yet). */
export function useMyRating(rideId: string, enabled: boolean) {
  return useQuery({ queryKey: queryKeys.myRating(rideId), queryFn: async () => (await api.rides.myRating(rideId)).rating, enabled });
}

/** My "Report a problem" tickets with the admin's replies. */
export function useMyTickets() {
  return useQuery({ queryKey: queryKeys.tickets, queryFn: async () => (await api.support.mine()).items });
}
