/**
 * Incoming ride requests while online. Each card shows WHERE the pickup is
 * (map + name + distance from me), the trip, the rider, and a 15-second timer:
 * "Accept Rs 70", ask for more (+Rs 10 / +20 / +30), or decline.
 * Shared requests have a fixed price: accept or decline only.
 * New requests arrive over the socket; we also re-fetch on reconnect.
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, Vibration, View } from 'react-native';
import type { RideRequestForDriver } from '@autoride/types';
import {
  Avatar,
  Banner,
  BigButton,
  Card,
  Chip,
  colors,
  describePlace,
  distance,
  errorMessage,
  Icon,
  MapView,
  minutes,
  PlaceTimeline,
  PulseRing,
  rupees,
  tabular,
} from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { useTracker } from '@/lib/location';
import { useNow, useOnReconnect, useRealtimeEvent } from '@/lib/realtime';

const COUNTER_STEPS = [1000, 2000, 3000]; // +Rs 10, +20, +30 (paisa)

/** Counter-offer amounts above the passenger's offer, capped at maxFare, without duplicates. */
function counterAmounts(r: RideRequestForDriver): number[] {
  const amounts = COUNTER_STEPS.map((step) => Math.min(r.maxFare, r.offeredFare + step)).filter((a) => a > r.offeredFare);
  return [...new Set(amounts)];
}

/** `hideWhenEmpty`: on a shared trip we only show the box when someone is asking. */
export function RideRequests({ hideWhenEmpty = false }: { hideWhenEmpty?: boolean } = {}) {
  const { t } = useTranslation();
  const [requests, setRequests] = useState<RideRequestForDriver[]>([]);
  const now = useNow(1000);

  const refresh = useCallback(() => {
    api.rides
      .requestsForMe()
      .then(setRequests)
      .catch(() => undefined);
  }, []);

  useEffect(refresh, [refresh]);
  useOnReconnect(refresh);

  useRealtimeEvent('ride:request', (request) => {
    Vibration.vibrate([0, 400, 200, 400]);
    setRequests((list) => [request, ...list.filter((r) => r.rideId !== request.rideId)]);
  });
  useRealtimeEvent('ride:request-closed', ({ rideId }) => {
    setRequests((list) => list.filter((r) => r.rideId !== rideId));
  });
  // The passenger accepted my offer (or the ride ended): it is no longer a request.
  useRealtimeEvent('ride:updated', (ride) => {
    if (ride.status !== 'REQUESTED') setRequests((list) => list.filter((r) => r.rideId !== ride.id));
  });

  // Hide requests whose 15 s ran out without an offer from us.
  const visible = requests.filter((r) => r.myBid || new Date(r.respondBy).getTime() > now);

  if (visible.length === 0) {
    if (hideWhenEmpty) return null;
    return (
      <Card style={{ alignItems: 'center', paddingVertical: 20 }}>
        <PulseRing size={40} />
        <Text style={{ fontSize: 16, color: colors.muted, textAlign: 'center', lineHeight: 24 }}>{t('driverApp.requests.none')}</Text>
      </Card>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      {visible.map((request, index) => (
        <RequestCard
          key={request.rideId}
          request={request}
          now={now}
          showMapInitially={index === 0}
          onOffered={(amount) =>
            setRequests((list) => list.map((r) => (r.rideId === request.rideId ? { ...r, myBid: { amount, status: 'PENDING' } } : r)))
          }
          onDeclined={() => setRequests((list) => list.filter((r) => r.rideId !== request.rideId))}
        />
      ))}
    </View>
  );
}

function RequestCard(props: {
  request: RideRequestForDriver;
  now: number;
  showMapInitially: boolean;
  onOffered: (amount: number) => void;
  onDeclined: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const { request: r } = props;
  const tracker = useTracker();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One map at a time keeps cheap phones fast; others can open theirs.
  const [showMap, setShowMap] = useState(props.showMapInitially);

  const secondsLeft = Math.max(0, Math.ceil((new Date(r.respondBy).getTime() - props.now) / 1000));
  const progress = Math.min(1, secondsLeft / 15);
  const urgent = secondsLeft <= 5;

  const shared = r.rideType === 'SHARED';
  const pickup = describePlace(r.pickup, lang);
  const drop = describePlace(r.drop, lang);

  async function offer(amount: number) {
    setBusy(true);
    setError(null);
    try {
      await api.rides.placeOffer(r.rideId, amount);
      props.onOffered(amount);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      {/* countdown bar along the top edge */}
      {!r.myBid && (
        <View style={{ height: 4, backgroundColor: colors.border }}>
          <View style={{ height: 4, width: `${progress * 100}%`, backgroundColor: urgent ? colors.danger : colors.primary }} />
        </View>
      )}

      {showMap ? (
        <MapView
          style={{ height: 170 }}
          interactive={false}
          initialCenter={r.pickup}
          initialZoom={14}
          fitPoints={[r.pickup, r.drop, ...(tracker.lastPosition ? [tracker.lastPosition] : [])]}
          markers={[
            { id: 'pickup', kind: 'pickup', lat: r.pickup.lat, lng: r.pickup.lng },
            { id: 'drop', kind: 'drop', lat: r.drop.lat, lng: r.drop.lng },
            ...(tracker.lastPosition ? [{ id: 'me', kind: 'auto' as const, ...tracker.lastPosition }] : []),
          ]}
        />
      ) : (
        <Pressable onPress={() => setShowMap(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingTop: 12 }}>
          <Icon name="map-outline" size={18} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '500', fontSize: 15 }}>{t('driverApp.requests.showMap')}</Text>
        </Pressable>
      )}

      <View style={{ padding: 16, gap: 14 }}>
        {/* price + timer */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontSize: 14, color: colors.subtle }}>{t('driverApp.requests.riderOffers')}</Text>
            <Text style={[{ fontSize: 34, fontWeight: '600', color: colors.text }, tabular]}>{rupees(r.offeredFare)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            {!r.myBid && <Chip icon="timer-outline" label={t('driverApp.requests.secondsLeft', { seconds: secondsLeft })} tone={urgent ? 'red' : 'yellow'} />}
            {shared && <Chip icon="account-group" label={t('shared.badge', { count: r.seats })} />}
          </View>
        </View>

        <PlaceTimeline
          pickup={{
            title: pickup.title,
            subtitle: [pickup.near, t('driverApp.requests.fromYou', { distance: distance(r.pickupDistanceMeters) })].filter(Boolean).join(' · '),
          }}
          drop={{
            title: drop.title,
            subtitle: [drop.near, t('driverApp.requests.trip', { distance: distance(r.distanceMeters), time: minutes(r.durationSeconds) })].filter(Boolean).join(' · '),
          }}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar name={r.riderName} size={36} />
          <Text style={{ flex: 1, fontSize: 16, color: colors.text }} numberOfLines={1}>
            {r.riderName ?? '—'}
          </Text>
          <Chip icon="star" label={r.riderRating.toFixed(1)} />
          <Chip icon="cash" label={t('driverApp.ride.cash')} />
        </View>

        {error && <Banner kind="error">{error}</Banner>}

        {r.myBid ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primaryLight, borderRadius: 12, padding: 12 }}>
            <ActivityIndicator color={colors.primary} />
            <Text style={{ flex: 1, color: colors.primaryDark, fontWeight: '500' }}>
              {t('driverApp.requests.offerSent', { price: rupees(r.myBid.amount) })}
            </Text>
          </View>
        ) : (
          <>
            <BigButton icon="check-bold" label={t('driverApp.requests.accept', { price: rupees(r.offeredFare) })} onPress={() => void offer(r.offeredFare)} loading={busy} />
            {shared ? (
              <Text style={{ fontSize: 14, color: colors.subtle, textAlign: 'center' }}>{t('shared.noCounter')}</Text>
            ) : (
            <>
            {counterAmounts(r).length > 0 && (
              <>
                <Text style={{ fontSize: 14, color: colors.subtle }}>{t('driverApp.requests.counterTitle')}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {counterAmounts(r).map((amount) => (
                    <BigButton
                      key={amount}
                      style={{ flex: 1, paddingHorizontal: 4, minHeight: 52 }}
                      variant="secondary"
                      label={rupees(amount)}
                      onPress={() => void offer(amount)}
                      disabled={busy}
                    />
                  ))}
                </View>
              </>
            )}
            </>
            )}
            <Pressable
              onPress={() => {
                void api.rides.decline(r.rideId).catch(() => undefined);
                props.onDeclined();
              }}
              style={{ alignSelf: 'center', padding: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Icon name="close" size={18} color={colors.subtle} />
              <Text style={{ fontSize: 15, fontWeight: '500', color: colors.muted }}>{t('driverApp.requests.decline')}</Text>
            </Pressable>
          </>
        )}
      </View>
    </Card>
  );
}
