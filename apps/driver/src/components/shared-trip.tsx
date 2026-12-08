/**
 * A shared trip: several passengers in one auto, each with their own ride.
 *
 *   map         every passenger's next stop (pickup, or drop once on board)
 *   top card    seats free + SOS
 *   passengers  one card each with THEIR next step: Arrived -> code + Start -> End
 *   requests    while seats are free, more passengers going the same way appear here
 *
 * Each passenger pays their own fixed price in cash when they get off.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CANCEL_POLICY, type CancelReason, RIDER_CANCEL_REASONS, type RideView, type SosResult, TERMINAL_RIDE_STATUSES } from '@autoride/types';
import {
  Avatar,
  Banner,
  BigButton,
  CancelSheet,
  Chip,
  colors,
  confirmAction,
  describePlace,
  errorMessage,
  MapView,
  type MapMarker,
  type MapViewHandle,
  rupees,
  SectionHeader,
  shadow,
  Sheet,
  SosButton,
  SosSheet,
  TextField,
} from '@autoride/mobile-ui';
import { PaymentChip } from '@/components/active-ride';
import { RideRequests } from '@/components/ride-requests';
import { api } from '@/lib/api';
import { useTracker } from '@/lib/location';
import { applyRideUpdate } from '@/lib/queries';
import { useNow } from '@/lib/realtime';

function openNavigation(lat: number, lng: number) {
  void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`);
}

export function SharedTrip({ rides, onRideEnded }: { rides: RideView[]; onRideEnded: (ride: RideView) => void }) {
  const { t } = useTranslation();
  const tracker = useTracker();
  const mapRef = useRef<MapViewHandle>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosBusy, setSosBusy] = useState(false);
  const [sosResult, setSosResult] = useState<SosResult | null>(null);
  const [sosError, setSosError] = useState<string | null>(null);

  const pool = rides.find((r) => r.pool)?.pool;
  const seatsTotal = pool?.seatsTotal ?? 4;
  const seatsTaken = rides.reduce((n, r) => n + r.seats, 0);
  const seatsFree = Math.max(0, seatsTotal - seatsTaken);

  // Each passenger's next stop: their pickup until they're on board, then their drop.
  const stops = rides.map((r) => ({ ride: r, onBoard: r.status === 'IN_PROGRESS', place: r.status === 'IN_PROGRESS' ? r.drop : r.pickup }));
  const markers: MapMarker[] = [
    ...stops.map((s) => ({ id: s.ride.id, kind: s.onBoard ? ('drop' as const) : ('pickup' as const), lat: s.place.lat, lng: s.place.lng })),
    ...(tracker.lastPosition ? [{ id: 'me', kind: 'auto' as const, ...tracker.lastPosition }] : []),
  ];

  // Re-frame the map when passengers join, board or leave.
  const stopKey = stops.map((s) => `${s.ride.id}:${s.onBoard}`).join('|');
  useEffect(() => {
    const points = [...stops.map((s) => s.place), ...(tracker.lastPosition ? [tracker.lastPosition] : [])];
    const timer = setTimeout(() => mapRef.current?.fitTo(points, 80), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopKey]);

  async function raiseSos() {
    setSosBusy(true);
    setSosError(null);
    try {
      const pos = tracker.lastPosition;
      setSosResult(await api.safety.sos({ rideId: rides[0]?.id, ...(pos ? { lat: pos.lat, lng: pos.lng } : {}) }));
    } catch (err: unknown) {
      setSosError(errorMessage(t, err));
    } finally {
      setSosBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <MapView ref={mapRef} style={{ flex: 1 }} initialCenter={stops[0]?.place ?? rides[0]!.pickup} initialZoom={14} markers={markers} />

      <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: 12 }}>
        <View style={[{ backgroundColor: colors.card, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }, shadow]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>{t('shared.tripTitle')}</Text>
            <Chip icon="seat-passenger" label={t('shared.seatsFree', { free: seatsFree, total: seatsTotal })} tone={seatsFree > 0 ? 'green' : 'neutral'} />
          </View>
          <SosButton onPress={() => setSosOpen(true)} />
        </View>
      </SafeAreaView>

      <Sheet style={{ maxHeight: '62%' }}>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingBottom: 6 }}>
          <SectionHeader title={t('shared.passengers')} right={<Chip label={String(rides.length)} />} />
          {rides.map((ride) => (
            <PassengerCard key={ride.id} ride={ride} onRideEnded={onRideEnded} />
          ))}
          {seatsFree > 0 && (
            <>
              <SectionHeader title={t('shared.morePassengers')} />
              <RideRequests hideWhenEmpty />
            </>
          )}
        </ScrollView>
      </Sheet>

      <SosSheet
        visible={sosOpen}
        forPassenger={false}
        busy={sosBusy}
        result={sosResult}
        error={sosError}
        onAlert={() => void raiseSos()}
        onClose={() => setSosOpen(false)}
      />
    </View>
  );
}

/** One passenger and their next step. */
function PassengerCard({ ride, onRideEnded }: { ride: RideView; onRideEnded: (ride: RideView) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const queryClient = useQueryClient();
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const now = useNow(1000);

  const onBoard = ride.status === 'IN_PROGRESS';
  const arrived = ride.status === 'ARRIVED';
  const next = describePlace(onBoard ? ride.drop : ride.pickup, lang);
  // "Passenger didn't come" unlocks after 5 minutes at the pickup (the server checks too).
  const waitedMs = arrived && ride.arrivedAt ? now - new Date(ride.arrivedAt).getTime() : 0;
  const noShowLeft = Math.max(0, CANCEL_POLICY.noShowWaitSeconds * 1000 - waitedMs);
  const noShowHint =
    noShowLeft > 0
      ? t('cancel.availableIn', { time: `${Math.floor(noShowLeft / 60000)}:${String(Math.floor((noShowLeft % 60000) / 1000)).padStart(2, '0')}` })
      : null;
  const statusLabel = onBoard ? t('shared.statusOnTrip') : arrived ? t('shared.statusArrived') : t('shared.statusComing');

  /** Runs a ride action; true when the server accepted it. */
  async function act(run: () => Promise<RideView>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const updated = await run();
      applyRideUpdate(queryClient, updated);
      if (TERMINAL_RIDE_STATUSES.includes(updated.status)) onRideEnded(updated);
      return true;
    } catch (err: unknown) {
      setError(errorMessage(t, err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 10, borderWidth: 1, borderColor: onBoard ? colors.primary : colors.border }, shadow]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar name={ride.rider?.name} size={42} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 17, fontWeight: '600', color: colors.text }} numberOfLines={1}>
            {ride.rider?.name ?? '—'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Chip label={statusLabel} tone={onBoard ? 'green' : arrived ? 'yellow' : 'neutral'} />
            <Chip icon="seat-passenger" label={t('shared.badge', { count: ride.seats })} />
            {ride.payment.method !== 'CASH' && <PaymentChip ride={ride} />}
          </View>
        </View>
        <Text style={{ fontSize: 20, fontWeight: '600', color: colors.primary }}>{rupees(ride.agreedFare)}</Text>
      </View>

      <Text style={{ fontSize: 15, fontWeight: '500', color: colors.text }}>
        {onBoard ? '🏁 ' : '📍 '}
        {next.title}
        {next.near ? <Text style={{ color: colors.muted, fontWeight: '500' }}> · {next.near}</Text> : null}
      </Text>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {ride.rider?.phone && (
          <BigButton style={{ flex: 1, minHeight: 46 }} variant="secondary" icon="phone" label={t('driverApp.ride.callRider')} onPress={() => void Linking.openURL(`tel:${ride.rider?.phone}`)} />
        )}
        <BigButton
          style={{ flex: 1, minHeight: 46 }}
          variant="secondary"
          icon="navigation-variant"
          label={t('driverApp.ride.navigate')}
          onPress={() => openNavigation((onBoard ? ride.drop : ride.pickup).lat, (onBoard ? ride.drop : ride.pickup).lng)}
        />
      </View>

      {error && <Banner kind="error">{error}</Banner>}

      {ride.status === 'DRIVER_ARRIVING' || ride.status === 'DRIVER_ASSIGNED' ? (
        <BigButton icon="map-marker-check" label={t('driverApp.ride.arrived')} loading={busy} onPress={() => void act(() => api.rides.arrived(ride.id))} />
      ) : arrived ? (
        <>
          <TextField
            label={t('driverApp.ride.enterCode')}
            icon="lock-outline"
            keyboardType="number-pad"
            maxLength={4}
            value={otp}
            onChangeText={(v) => setOtp(v.replace(/\D/g, ''))}
            style={{ fontSize: 24, letterSpacing: 12, fontWeight: '600' }}
            placeholder="• • • •"
          />
          <BigButton icon="play" label={t('driverApp.ride.startTrip')} loading={busy} disabled={otp.length !== 4} onPress={() => void act(() => api.rides.start(ride.id, otp))} />
        </>
      ) : (
        <BigButton
          variant="danger"
          icon="flag-checkered"
          label={t('driverApp.ride.endTrip')}
          loading={busy}
          onPress={() =>
            confirmAction({
              title: t('driverApp.ride.endTripConfirm'),
              yes: t('driverApp.ride.yes'),
              no: t('driverApp.ride.no'),
              tone: 'danger',
              onYes: () => void act(() => api.rides.complete(ride.id)),
            })
          }
        />
      )}

      {!onBoard && (
        <Pressable onPress={() => setCancelOpen(true)} style={{ alignSelf: 'center', padding: 2 }}>
          <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '500' }}>{t('driverApp.ride.cancelRide')}</Text>
        </Pressable>
      )}

      <CancelSheet
        visible={cancelOpen}
        reasons={RIDER_CANCEL_REASONS.map((code) => ({ code, disabledHint: code === 'passenger_no_show' ? noShowHint : null }))}
        warning={t('cancel.lateWarning')}
        busy={busy}
        error={error}
        onConfirm={(reason: CancelReason) =>
          void act(() => api.rides.cancel(ride.id, reason)).then((ok) => ok && setCancelOpen(false))
        }
        onClose={() => setCancelOpen(false)}
      />
    </View>
  );
}
