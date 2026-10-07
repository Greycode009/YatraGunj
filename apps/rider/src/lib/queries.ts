/** Server data hooks (TanStack Query) for the passenger app. */
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from './api';

export const queryKeys = {
  activeRide: ['rider', 'active-ride'] as const,
  ride: (id: string) => ['rider', 'ride', id] as const,
  offers: (id: string) => ['rider', 'offers', id] as const,
  myRating: (id: string) => ['rider', 'my-rating', id] as const,
  history: ['rider', 'history'] as const,
  places: ['rider', 'places'] as const,
  tickets: ['rider', 'tickets'] as const,
};

/** Do I have a ride in progress? (Used to jump straight to the ride screen.) */
export function useActiveRide() {
  return useQuery({ queryKey: queryKeys.activeRide, queryFn: async () => (await api.rides.active('rider')).ride });
}

export function useRide(id: string) {
  return useQuery({ queryKey: queryKeys.ride(id), queryFn: () => api.rides.get(id) });
}

export function useOffers(id: string, enabled: boolean) {
  return useQuery({ queryKey: queryKeys.offers(id), queryFn: () => api.rides.offers(id), enabled, refetchInterval: enabled ? 10_000 : false });
}

/** The stars I already gave for this ride (null = not rated yet). */
export function useMyRating(id: string, enabled: boolean) {
  return useQuery({ queryKey: queryKeys.myRating(id), queryFn: async () => (await api.rides.myRating(id)).rating, enabled });
}

/** "My rides", 20 at a time. `fetchNextPage()` loads the next 20. */
export function useRideHistory() {
  return useInfiniteQuery({
    queryKey: queryKeys.history,
    queryFn: ({ pageParam }) => api.rides.history('rider', pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Home / Work shortcuts + recent destinations (booking screen, settings). */
export function useSavedPlaces() {
  return useQuery({ queryKey: queryKeys.places, queryFn: () => api.passenger.places(), staleTime: 60_000 });
}

/** My "Report a problem" tickets with the admin's replies. */
export function useMyTickets() {
  return useQuery({ queryKey: queryKeys.tickets, queryFn: async () => (await api.support.mine()).items });
}
