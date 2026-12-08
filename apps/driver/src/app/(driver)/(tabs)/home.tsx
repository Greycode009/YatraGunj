/**
 * Home decides what the rider sees:
 *   not approved yet          -> registration steps
 *   one private ride          -> the active ride screen (map + buttons)
 *   shared passengers         -> the shared trip screen (all passengers, seats)
 *   private ride just ended   -> summary (collect cash, rate the passenger)
 *   otherwise                 -> ONLINE/OFFLINE button + incoming requests
 * When a shared passenger gets off we show a small "collect Rs X" notice instead,
 * because others may still be in the auto.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { type RideView, TERMINAL_RIDE_STATUSES } from '@autoride/types';
import { Banner, BigButton, Body, colors, errorMessage, Icon, Loading, rupees, Screen } from '@autoride/mobile-ui';
import { ActiveRide, RideFinished } from '@/components/active-ride';
import { OnlinePanel } from '@/components/online-panel';
import { RegistrationView } from '@/components/registration-view';
import { SharedTrip } from '@/components/shared-trip';
import { applyRideUpdate, queryKeys, useActiveRides, useDriverMe } from '@/lib/queries';
import { useOnReconnect, useRealtimeEvent } from '@/lib/realtime';

export default function HomeScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const me = useDriverMe();
  const approved = me.data?.verificationStatus === 'APPROVED';
  const live = useActiveRides(approved);
  const [finished, setFinished] = useState<RideView | null>(null);
  /** Shared passengers who just got off / cancelled (newest first). */
  const [notices, setNotices] = useState<RideView[]>([]);

  /** Rides we already showed as ended: a later update (e.g. the passenger paid online) only refreshes them. */
  const ended = useRef(new Set<string>());

  function rideEnded(ride: RideView) {
    applyRideUpdate(queryClient, ride);
    for (const key of [queryKeys.todayStats, queryKeys.earnings, queryKeys.history, queryKeys.wallet]) void queryClient.invalidateQueries({ queryKey: key });
    if (ended.current.has(ride.id)) {
      // Never re-open an old ride's summary over the ride the driver is doing now.
      setFinished((shown) => (shown?.id === ride.id ? ride : shown));
      setNotices((list) => list.map((r) => (r.id === ride.id ? ride : r)));
      return;
    }
    ended.current.add(ride.id);
    if (ride.rideType === 'SHARED') setNotices((list) => [ride, ...list.filter((r) => r.id !== ride.id)].slice(0, 4));
    else setFinished(ride);
  }
  const dismiss = (id: string) => setNotices((list) => list.filter((r) => r.id !== id));

  // Live: a passenger accepted my offer / cancelled / a ride changed.
  useRealtimeEvent('ride:updated', (ride) => {
    if (TERMINAL_RIDE_STATUSES.includes(ride.status)) rideEnded(ride);
    else applyRideUpdate(queryClient, ride);
  });
  useOnReconnect(() => void live.refetch());

  if (me.isLoading) return <Loading />;
  if (!me.data) {
    return (
      <Screen>
        <Body>{errorMessage(t, me.error)}</Body>
        <BigButton label={t('common.retry')} onPress={() => void me.refetch()} />
      </Screen>
    );
  }

  if (finished) return <RideFinished ride={finished} onDone={() => setFinished(null)} />;

  const rides = live.data ?? [];
  const noticeList = <SharedNotices notices={notices} onDismiss={dismiss} />;
  if (approved && rides.length === 1 && rides[0]!.rideType === 'PRIVATE') return <ActiveRide ride={rides[0]!} onFinished={rideEnded} />;
  if (approved && rides.length > 0) {
    return (
      <View style={{ flex: 1 }}>
        <SharedTrip rides={rides} onRideEnded={rideEnded} />
        <View style={{ position: 'absolute', left: 12, right: 12, top: 120 }}>{noticeList}</View>
      </View>
    );
  }

  return (
    <Screen padded={false} refreshing={me.isRefetching} onRefresh={() => void me.refetch()}>
      {notices.length > 0 && <View style={{ padding: 16, paddingBottom: 0 }}>{noticeList}</View>}
      {approved ? <OnlinePanel driver={me.data} /> : <RegistrationView driver={me.data} />}
    </Screen>
  );
}

/** "Collect Rs 60 from Ram" (or "passenger cancelled") — tap × to hide. */
function SharedNotices({ notices, onDismiss }: { notices: RideView[]; onDismiss: (id: string) => void }) {
  const { t } = useTranslation();
  if (notices.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      {notices.map((r) => {
        const name = r.rider?.name ?? '—';
        const done = r.status === 'COMPLETED';
        return (
          <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ flex: 1 }}>
              <Banner kind={done ? 'success' : 'warning'}>
                {done
                  ? r.payment.paid
                    ? `${name}: ${t('payment.paidRider')}`
                    : t('shared.collect', { price: rupees(r.agreedFare), name })
                  : `${name}: ${t(`history.status.${r.status}`)}`}
              </Banner>
            </View>
            <Pressable onPress={() => onDismiss(r.id)} accessibilityRole="button" style={{ padding: 6 }}>
              <Icon name="close-circle" size={24} color={colors.muted} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

