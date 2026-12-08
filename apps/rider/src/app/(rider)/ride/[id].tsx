/**
 * One ride, from "finding autos" to "pay cash".
 *   BIDDING                       -> offers appear live; tap Accept on one
 *   DRIVER_ARRIVING / ARRIVED     -> auto moves on the map; trip code; call driver
 *   IN_PROGRESS                   -> on the way to the destination
 *   finished                      -> pay cash / no auto found / cancelled
 * The file name [id].tsx means the URL is /ride/<rideId>.
 */
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as Location from 'expo-location';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CANCEL_POLICY,
  type CancelReason,
  type DriverLocationUpdate,
  type PassengerCancelReason,
  type RideBidView,
  type SosResult,
  TERMINAL_RIDE_STATUSES,
} from '@autoride/types';
import {
  Banner,
  BigButton,
  Body,
  CancelSheet,
  Chip,
  colors,
  errorMessage,
  Loading,
  MapView,
  type MapMarker,
  type MapViewHandle,
  PulseRing,
  rupees,
  SectionHeader,
  shadow,
  Sheet,
  SosButton,
  SosSheet,
  StepProgress,
  tabular,
  weight,
} from '@autoride/mobile-ui';
import { DriverCard, OfferCard, RideEnd, RidePayment, TripCode } from '@/components/ride-parts';
import { api } from '@/lib/api';
import { queryKeys, useOffers, useRide } from '@/lib/queries';
import { useNow, useOnReconnect, useRealtimeEvent } from '@/lib/realtime';

const TERMINAL: readonly string[] = TERMINAL_RIDE_STATUSES;

export default function RideScreen() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const rideQuery = useRide(id);
  const ride = rideQuery.data;
  const bidding = ride?.status === 'BIDDING';
  const offersQuery = useOffers(id, bidding);
  const [driverPos, setDriverPos] = useState<DriverLocationUpdate | null>(null);
  const [busyOffer, setBusyOffer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosBusy, setSosBusy] = useState(false);
  const [sosResult, setSosResult] = useState<SosResult | null>(null);
  const [sosError, setSosError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareFallback, setShareFallback] = useState<string | null>(null);
  const mapRef = useRef<MapViewHandle>(null);
  const now = useNow(1000);

  // ---- live updates
  useRealtimeEvent('ride:updated', (updated) => {
    if (updated.id !== id) return;
    queryClient.setQueryData(queryKeys.ride(id), updated);
    if (TERMINAL.includes(updated.status)) queryClient.setQueryData(queryKeys.activeRide, null);
  });
  useRealtimeEvent('ride:bid', (bid) => {
    if (bid.rideId !== id) return;
    queryClient.setQueryData<RideBidView[]>(queryKeys.offers(id), (list = []) => [bid, ...list.filter((b) => b.id !== bid.id)]);
  });
  useRealtimeEvent('ride:driver-location', (update) => {
    if (update.rideId === id) setDriverPos(update);
  });
  useOnReconnect(() => {
    void rideQuery.refetch();
    if (bidding) void offersQuery.refetch();
  });

  // ---- keep the map framed on what matters
  const hasDriverPos = driverPos !== null;
  useEffect(() => {
    if (!ride) return;
    const target = ride.status === 'IN_PROGRESS' ? ride.drop : ride.pickup;
    const points = driverPos ? [target, driverPos] : ride.status === 'BIDDING' ? [ride.pickup] : [ride.pickup, ride.drop];
    const timer = setTimeout(() => mapRef.current?.fitTo(points, 90), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ride?.status, hasDriverPos]);

  if (!ride) return rideQuery.isLoading ? <Loading /> : <Banner kind="error">{errorMessage(t, rideQuery.error)}</Banner>;

  if (TERMINAL.includes(ride.status)) {
    return (
      <RideEnd
        ride={ride}
        onDone={() => {
          // Clear it now: home would otherwise see the old ride and open it again.
          queryClient.setQueryData(queryKeys.activeRide, null);
          router.replace('/home');
        }}
      />
    );
  }

  async function accept(offer: RideBidView) {
    setBusyOffer(offer.id);
    setError(null);
    try {
      const updated = await api.rides.acceptOffer(id, offer.id);
      queryClient.setQueryData(queryKeys.ride(id), updated);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
      void offersQuery.refetch();
    } finally {
      setBusyOffer(null);
    }
  }

  async function cancel(reason: CancelReason) {
    setCancelBusy(true);
    setCancelError(null);
    try {
      const updated = await api.rides.cancel(id, reason);
      queryClient.setQueryData(queryKeys.ride(id), updated);
      setCancelOpen(false);
    } catch (err: unknown) {
      setCancelError(errorMessage(t, err));
    } finally {
      setCancelBusy(false);
    }
  }

  /** SOS: alert AutoRide + the emergency contact, with the phone's last GPS if we have it. */
  async function raiseSos() {
    setSosBusy(true);
    setSosError(null);
    try {
      const pos = await Location.getLastKnownPositionAsync().catch(() => null);
      const result = await api.safety.sos({ rideId: id, ...(pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : {}) });
      setSosResult(result);
    } catch (err: unknown) {
      setSosError(errorMessage(t, err));
    } finally {
      setSosBusy(false);
    }
  }

  /** Share a live tracking link with family (WhatsApp, Viber, SMS… whatever the phone offers). */
  async function shareTrip() {
    setSharing(true);
    setError(null);
    try {
      const link = await api.safety.shareRide(id);
      try {
        await Share.share({ message: t('safety.shareMessage', { url: link.url }) });
      } catch {
        setShareFallback(link.url); // no share sheet (e.g. some browsers): show the link to copy
      }
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setSharing(false);
    }
  }

  // Same rule as the server: after the rider arrived, or 2 min after they accepted, it's a "late" cancel.
  const late =
    ride.status === 'ARRIVED' ||
    (ride.assignedAt !== null && now - new Date(ride.assignedAt).getTime() > CANCEL_POLICY.freeCancelSeconds * 1000);
  const cancelReasons: PassengerCancelReason[] = bidding
    ? ['changed_plans', 'waited_too_long', 'other']
    : ['rider_too_far', 'changed_plans', 'rider_asked_to_cancel', 'waited_too_long', 'other'];

  const offers = (offersQuery.data ?? []).filter((o) => new Date(o.expiresAt).getTime() > now).sort((a, b) => a.amount - b.amount);
  const markers: MapMarker[] = [
    { id: 'pickup', kind: 'pickup', lat: ride.pickup.lat, lng: ride.pickup.lng },
    { id: 'drop', kind: 'drop', lat: ride.drop.lat, lng: ride.drop.lng },
    ...(driverPos ? [{ id: 'auto', kind: 'auto' as const, lat: driverPos.lat, lng: driverPos.lng }] : []),
  ];
  const title =
    ride.status === 'ARRIVED'
      ? t('riderApp.ride.driverArrived')
      : ride.status === 'IN_PROGRESS'
        ? t('riderApp.ride.onTrip')
        : t('riderApp.ride.driverComing');

  const step = ride.status === 'IN_PROGRESS' ? 2 : ride.status === 'ARRIVED' ? 1 : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <MapView ref={mapRef} style={{ flex: 1 }} initialCenter={ride.pickup} initialZoom={15} markers={markers} />

      {/* progress floating over the map (once a driver is coming) */}
      {!bidding && (
        <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: 12 }}>
          <View style={[{ backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border }, shadow]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ flex: 1, fontSize: 18, fontWeight: weight.semibold, color: colors.text }}>{title}</Text>
              <SosButton onPress={() => setSosOpen(true)} />
            </View>
            <StepProgress current={step} steps={[t('riderApp.ride.steps.coming'), t('riderApp.ride.steps.arrived'), t('riderApp.ride.steps.onTrip')]} />
            {ride.rideType === 'SHARED' && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Chip icon="account-group" label={t('shared.badge', { count: ride.seats })} />
                {ride.pool && (
                  <Chip label={t('shared.poolInfo', { passengers: ride.pool.passengers, taken: ride.pool.seatsTaken, total: ride.pool.seatsTotal })} />
                )}
              </View>
            )}
          </View>
        </SafeAreaView>
      )}

      <Sheet style={{ maxHeight: '64%' }}>
        {error && <Banner kind="error">{error}</Banner>}

        {bidding ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <PulseRing size={36} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 19, fontWeight: weight.semibold, color: colors.text }}>{t('riderApp.searching.title')}</Text>
                <Text style={{ fontSize: 14, color: colors.subtle, lineHeight: 20 }}>{t('riderApp.searching.subtitle')}</Text>
                {ride.rideType === 'SHARED' && (
                  <Chip icon="account-group" label={`${t('shared.badge', { count: ride.seats })} · ${rupees(ride.offeredFare)}`} style={{ marginTop: 4 }} />
                )}
              </View>
            </View>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
              {offers.length === 0 ? (
                <Body muted center>
                  {t('riderApp.searching.waiting')}
                </Body>
              ) : (
                <>
                  <SectionHeader title={t('riderApp.searching.offersTitle')} right={<Text style={[{ fontSize: 15, color: colors.subtle }, tabular]}>{offers.length}</Text>} />
                  {offers.map((offer) => (
                    <OfferCard key={offer.id} offer={offer} busy={busyOffer === offer.id} onAccept={() => void accept(offer)} />
                  ))}
                </>
              )}
            </ScrollView>
          </>
        ) : (
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 16 }}>
            {ride.tripOtp && ride.status !== 'IN_PROGRESS' && <TripCode code={ride.tripOtp} />}
            {ride.driver && <DriverCard driver={ride.driver} price={ride.agreedFare} />}
            {ride.driver && <RidePayment ride={ride} />}
            <BigButton variant="secondary" icon="share-variant" label={t('safety.shareTrip')} loading={sharing} onPress={() => void shareTrip()} />
            {shareFallback && <Banner kind="info">{shareFallback}</Banner>}
          </ScrollView>
        )}

        {ride.status !== 'IN_PROGRESS' && (
          <Pressable onPress={() => setCancelOpen(true)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 }}>
            <Text style={{ color: colors.danger, fontSize: 15, fontWeight: weight.medium }}>
              {bidding ? t('riderApp.searching.cancel') : t('riderApp.ride.cancel')}
            </Text>
          </Pressable>
        )}
      </Sheet>

      <SosSheet
        visible={sosOpen}
        forPassenger
        busy={sosBusy}
        result={sosResult}
        error={sosError}
        onAlert={() => void raiseSos()}
        onClose={() => setSosOpen(false)}
      />

      <CancelSheet
        visible={cancelOpen}
        reasons={cancelReasons.map((code) => ({ code }))}
        warning={late ? t('cancel.lateWarning') : null}
        error={cancelError}
        busy={cancelBusy}
        onConfirm={(reason) => void cancel(reason)}
        onClose={() => setCancelOpen(false)}
      />
    </View>
  );
}
