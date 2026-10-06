/**
 * The ride the driver is doing right now (full-screen map + bottom sheet):
 *   DRIVER_ARRIVING -> Navigate / Call rider / "I've arrived"
 *   ARRIVED         -> type the rider's 4-digit code -> "Start trip"
 *   IN_PROGRESS     -> Navigate to the drop / "End trip"
 * When the ride ends, `onFinished` shows the summary (collect cash).
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CANCEL_POLICY,
  type CancelReason,
  PASSENGER_TAGS,
  RIDER_CANCEL_REASONS,
  type RideView,
  type SosResult,
  TERMINAL_RIDE_STATUSES,
  type SubmitRatingRequest,
} from '@autoride/types';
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
  Icon,
  MapView,
  type MapMarker,
  methodLabel,
  type MapViewHandle,
  PlaceTimeline,
  RatingCard,
  rupees,
  shadow,
  Sheet,
  SosButton,
  SosSheet,
  StepProgress,
  TextField,
} from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { useTracker } from '@/lib/location';
import { applyRideUpdate, queryKeys, useMyRating } from '@/lib/queries';
import { useNow } from '@/lib/realtime';

const TERMINAL: readonly string[] = TERMINAL_RIDE_STATUSES;

function openNavigation(lat: number, lng: number) {
  void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`);
}

export function ActiveRide({ ride, onFinished }: { ride: RideView; onFinished: (ride: RideView) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const queryClient = useQueryClient();
  const tracker = useTracker();
  const mapRef = useRef<MapViewHandle>(null);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosBusy, setSosBusy] = useState(false);
  const [sosResult, setSosResult] = useState<SosResult | null>(null);
  const [sosError, setSosError] = useState<string | null>(null);
  const now = useNow(1000);

  const goingToDrop = ride.status === 'IN_PROGRESS';
  const target = goingToDrop ? ride.drop : ride.pickup;
  const step = ride.status === 'IN_PROGRESS' ? 2 : ride.status === 'ARRIVED' ? 1 : 0;

  // Re-frame the map when the leg changes (to pickup -> to drop).
  useEffect(() => {
    const points = [target, ...(tracker.lastPosition ? [tracker.lastPosition] : [])];
    const timer = setTimeout(() => mapRef.current?.fitTo(points, 90), 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ride.status]);

  async function act(run: () => Promise<RideView>) {
    setBusy(true);
    setError(null);
    try {
      const updated = await run();
      if (TERMINAL.includes(updated.status)) onFinished(updated);
      else applyRideUpdate(queryClient, updated);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  /** SOS from the rider: alerts AutoRide support with our last GPS point. */
  async function raiseSos() {
    setSosBusy(true);
    setSosError(null);
    try {
      const pos = tracker.lastPosition;
      setSosResult(await api.safety.sos({ rideId: ride.id, ...(pos ? { lat: pos.lat, lng: pos.lng } : {}) }));
    } catch (err: unknown) {
      setSosError(errorMessage(t, err));
    } finally {
      setSosBusy(false);
    }
  }

  async function cancel(reason: CancelReason) {
    setBusy(true);
    setCancelError(null);
    try {
      const updated = await api.rides.cancel(ride.id, reason);
      setCancelOpen(false);
      onFinished(updated);
    } catch (err: unknown) {
      setCancelError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  // "Passenger didn't come" unlocks after waiting 5 minutes at the pickup (the server checks this too).
  const waitedMs = ride.arrivedAt ? now - new Date(ride.arrivedAt).getTime() : 0;
  const noShowLeft = Math.max(0, CANCEL_POLICY.noShowWaitSeconds * 1000 - (ride.status === 'ARRIVED' ? waitedMs : 0));
  const noShowHint =
    noShowLeft > 0
      ? t('cancel.availableIn', { time: `${Math.floor(noShowLeft / 60000)}:${String(Math.floor((noShowLeft % 60000) / 1000)).padStart(2, '0')}` })
      : null;

  function confirm(title: string, onYes: () => void) {
    confirmAction({ title, yes: t('driverApp.ride.yes'), no: t('driverApp.ride.no'), onYes });
  }

  const markers: MapMarker[] = [
    { id: 'pickup', kind: 'pickup', lat: ride.pickup.lat, lng: ride.pickup.lng },
    { id: 'drop', kind: 'drop', lat: ride.drop.lat, lng: ride.drop.lng },
    ...(tracker.lastPosition ? [{ id: 'me', kind: 'auto' as const, ...tracker.lastPosition }] : []),
  ];
  const pickup = describePlace(ride.pickup, lang);
  const drop = describePlace(ride.drop, lang);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <MapView ref={mapRef} style={{ flex: 1 }} initialCenter={ride.pickup} initialZoom={15} markers={markers} />

      {/* progress card floating over the map */}
      <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: 12 }}>
        <View style={[{ backgroundColor: colors.card, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }, shadow]}>
          <View style={{ flex: 1 }}>
            <StepProgress
              current={step}
              steps={[t('driverApp.ride.steps.toPickup'), t('driverApp.ride.steps.arrived'), t('driverApp.ride.steps.onTrip')]}
            />
          </View>
          <SosButton onPress={() => setSosOpen(true)} />
        </View>
      </SafeAreaView>

      <Sheet>
        {/* rider + quick actions */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={ride.rider?.name} size={50} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 19, fontWeight: '900', color: colors.text }} numberOfLines={1}>
              {ride.rider?.name ?? '—'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
              <Chip icon="star" label={(ride.rider?.rating ?? 5).toFixed(1)} tone="yellow" />
              <PaymentChip ride={ride} />
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.muted }}>{t('driverApp.ride.fare')}</Text>
            <Text style={{ fontSize: 24, fontWeight: '900', color: colors.primary }}>{rupees(ride.agreedFare)}</Text>
          </View>
        </View>

        {/* quick actions on their own row so long Nepali labels never get squeezed */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {ride.rider?.phone && (
            <BigButton
              style={{ flex: 1, minHeight: 50 }}
              variant="secondary"
              icon="phone"
              label={t('driverApp.ride.callRider')}
              onPress={() => void Linking.openURL(`tel:${ride.rider?.phone}`)}
            />
          )}
          <BigButton
            style={{ flex: 1, minHeight: 50 }}
            variant="secondary"
            icon="navigation-variant"
            label={t('driverApp.ride.navigate')}
            onPress={() => openNavigation(target.lat, target.lng)}
          />
        </View>

        <PlaceTimeline
          active={goingToDrop ? 'drop' : 'pickup'}
          pickup={{ title: pickup.title, ...(pickup.near ? { subtitle: pickup.near } : {}) }}
          drop={{ title: drop.title, ...(drop.near ? { subtitle: drop.near } : {}) }}
        />

        {error && <Banner kind="error">{error}</Banner>}

        {ride.status === 'DRIVER_ARRIVING' || ride.status === 'DRIVER_ASSIGNED' ? (
          <BigButton icon="map-marker-check" label={t('driverApp.ride.arrived')} loading={busy} onPress={() => void act(() => api.rides.arrived(ride.id))} />
        ) : ride.status === 'ARRIVED' ? (
          <>
            <TextField
              label={t('driverApp.ride.enterCode')}
              icon="lock-outline"
              keyboardType="number-pad"
              maxLength={4}
              value={otp}
              onChangeText={(v) => setOtp(v.replace(/\D/g, ''))}
              style={{ fontSize: 28, letterSpacing: 14, fontWeight: '800' }}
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
            onPress={() => confirm(t('driverApp.ride.endTripConfirm'), () => void act(() => api.rides.complete(ride.id)))}
          />
        )}

        {ride.status !== 'IN_PROGRESS' && (
          <Pressable onPress={() => setCancelOpen(true)} style={{ alignSelf: 'center', padding: 4 }}>
            <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '700' }}>{t('driverApp.ride.cancelRide')}</Text>
          </Pressable>
        )}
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

      <CancelSheet
        visible={cancelOpen}
        reasons={RIDER_CANCEL_REASONS.map((code) => ({ code, disabledHint: code === 'passenger_no_show' ? noShowHint : null }))}
        warning={t('cancel.lateWarning')}
        error={cancelError}
        busy={busy}
        onConfirm={(reason) => void cancel(reason)}
        onClose={() => setCancelOpen(false)}
      />
    </View>
  );
}

/** Shown after a ride ends: collect cash (or "rider cancelled"). */
export function RideFinished({ ride, onDone }: { ride: RideView; onDone: () => void }) {
  const { t } = useTranslation();
  const completed = ride.status === 'COMPLETED';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: completed ? colors.primary : colors.background }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 22 }}>
        <View style={{ alignSelf: 'center', width: 96, height: 96, borderRadius: 48, backgroundColor: completed ? 'rgba(255,255,255,0.2)' : colors.warningBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={completed ? 'check-bold' : 'close'} size={56} color={completed ? colors.white : colors.warning} />
        </View>
        {completed ? (
          <View style={[{ backgroundColor: colors.card, borderRadius: 24, padding: 22, alignItems: 'center', gap: 6 }, shadow]}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.muted }}>{t('driverApp.ride.completed')}</Text>
            <Text style={{ fontSize: 46, fontWeight: '900', color: colors.text }}>{rupees(ride.agreedFare)}</Text>
            <FinishedPayment ride={ride} />
            {ride.commission !== null && (
              <Text style={{ fontSize: 13, color: colors.muted }}>{t('adminApp.dashboard.commission')}: {rupees(ride.commission)}</Text>
            )}
          </View>
        ) : (
          <Banner kind="warning">{ride.status === 'CANCELLED_BY_RIDER' ? t('driverApp.ride.riderCancelled') : t(`history.status.${ride.status}`)}</Banner>
        )}
        {completed && <RatePassenger ride={ride} />}
        <BigButton
          variant={completed ? 'accent' : 'primary'}
          icon="check"
          label={completed ? t('driverApp.ride.done') : t('driverApp.ride.ok')}
          onPress={onDone}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Stars for the passenger after a finished trip (once; "Skip" just hides it). */
function RatePassenger({ ride }: { ride: RideView }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const existing = useMyRating(ride.id, true);
  const [skipped, setSkipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (existing.isLoading || skipped) return null;
  if (existing.data) return <Banner kind="success">{t('rating.thanks')}</Banner>;

  async function submit(input: SubmitRatingRequest) {
    setBusy(true);
    setError(null);
    try {
      const rating = await api.rides.rate(ride.id, input);
      queryClient.setQueryData(queryKeys.myRating(ride.id), rating);
      void queryClient.invalidateQueries({ queryKey: queryKeys.history });
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <RatingCard
      title={t('rating.titleRider')}
      name={ride.rider?.name ?? null}
      tags={PASSENGER_TAGS}
      busy={busy}
      error={error}
      onSubmit={(input) => void submit(input)}
      onSkip={() => setSkipped(true)}
    />
  );
}

/** "Cash" / "Passenger pays with eSewa" / "Paid online ✓" */
export function PaymentChip({ ride }: { ride: RideView }) {
  const { t } = useTranslation();
  if (ride.payment.paid) return <Chip icon="check-decagram" label={t('payment.paid')} tone="green" />;
  if (ride.payment.method === 'CASH') return <Chip icon="cash" label={t('driverApp.ride.cash')} tone="green" />;
  return <Chip icon="wallet" label={t('payment.passengerPays', { method: methodLabel(t, ride.payment.method) })} tone="blue" />;
}

/** After the trip: collect cash, or wait for the online payment (with a cash fallback). */
function FinishedPayment({ ride }: { ride: RideView }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const price = rupees(ride.agreedFare);

  if (ride.payment.paid) return <Chip icon="check-decagram" label={t('payment.paidRider')} tone="green" style={{ alignSelf: 'center' }} />;
  if (ride.payment.method === 'CASH') {
    return <Chip icon="cash" label={t('driverApp.ride.collectCash', { price })} tone="green" style={{ alignSelf: 'center' }} />;
  }
  return (
    <View style={{ alignSelf: 'stretch', gap: 8, alignItems: 'center' }}>
      <Chip icon="timer-sand" label={t('payment.waitingOnline', { method: methodLabel(t, ride.payment.method) })} tone="blue" />
      <BigButton
        variant="secondary"
        icon="cash"
        label={t('payment.tookCash')}
        loading={busy}
        style={{ alignSelf: 'stretch' }}
        onPress={() =>
          confirmAction({
            title: t('payment.tookCashConfirm', { price }),
            yes: t('driverApp.ride.yes'),
            no: t('driverApp.ride.no'),
            onYes: () => {
              setBusy(true);
              void api.payments
                .cashReceived(ride.id)
                .catch((err: unknown) => setError(errorMessage(t, err)))
                .finally(() => setBusy(false));
            },
          })
        }
      />
      {error && <Banner kind="error">{error}</Banner>}
    </View>
  );
}
