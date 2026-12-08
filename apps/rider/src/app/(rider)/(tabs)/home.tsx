/**
 * Booking in 3 steps on one screen (Uber/inDrive style):
 *   1. pickup  — drag the map so the pin is on your spot, add a landmark ("near Dhamboji chowk")
 *   2. drop    — same for the destination
 *   3. offer   — Private (suggested price; lower it with −, or raise it with +) or Shared
 *                (fixed price per seat, choose 1–3 seats), then "Find auto"
 * Steps 1–2 show shortcuts: Home / Work (saved by the passenger) and recent destinations.
 * If a ride is already in progress, we jump straight to it.
 */
import { useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type FareEstimate, NEPALGUNJ_CENTER, type RecentPlace, type RidePlace, type SavedPlace, type SavedPlaceKind } from '@autoride/types';
import {
  Banner,
  BigButton,
  BrandLogo,
  Chip,
  colors,
  describePlace,
  distance,
  errorMessage,
  Icon,
  IconButton,
  MapView,
  type MapMarker,
  type MapViewHandle,
  minutes,
  PlaceTimeline,
  randomId,
  rupees,
  shadow,
  tabular,
  Sheet,
  TextField,
} from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useActiveRide, useSavedPlaces } from '@/lib/queries';

type Step = 'pickup' | 'drop' | 'offer';
const PRICE_STEP = 1000; // Rs 10
type RideKind = 'PRIVATE' | 'SHARED';

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const queryClient = useQueryClient();
  const active = useActiveRide();
  const places = useSavedPlaces();
  const mapRef = useRef<MapViewHandle>(null);

  const [step, setStep] = useState<Step>('pickup');
  const [center, setCenter] = useState<{ lat: number; lng: number }>(NEPALGUNJ_CENTER);
  const [landmark, setLandmark] = useState('');
  const [pickup, setPickup] = useState<RidePlace | null>(null);
  const [drop, setDrop] = useState<RidePlace | null>(null);
  const [estimate, setEstimate] = useState<FareEstimate | null>(null);
  const [offer, setOffer] = useState(0);
  const [kind, setKind] = useState<RideKind>('PRIVATE');
  const [seats, setSeats] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noLocation, setNoLocation] = useState(false);
  const [savingPlace, setSavingPlace] = useState<SavedPlaceKind | null>(null);
  const [placeNotice, setPlaceNotice] = useState<string | null>(null);
  // One key per "Find auto" screen: a retry on a bad network can't create two rides.
  const idempotencyKey = useRef(randomId());
  const sentBody = useRef<string | null>(null);

  // A ride in progress? Go to it.
  useEffect(() => {
    if (active.data) router.replace(`/ride/${active.data.id}`);
  }, [active.data]);

  // Start the map at the rider's GPS position.
  useEffect(() => {
    void (async () => {
      try {
        const { granted } = await Location.requestForegroundPermissionsAsync();
        if (!granted) return setNoLocation(true);
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        mapRef.current?.flyTo(pos.coords.latitude, pos.coords.longitude, 17);
      } catch {
        setNoLocation(true);
      }
    })();
  }, []);

  function confirmPickup() {
    setPickup({ ...center, landmark: landmark.trim() || null });
    setLandmark('');
    setStep('drop');
  }

  async function confirmDrop() {
    if (!pickup) return;
    const dropPlace = { ...center, landmark: landmark.trim() || null };
    setBusy(true);
    setError(null);
    try {
      const est = await api.rides.estimate(pickup, dropPlace);
      setDrop(dropPlace);
      setEstimate(est);
      setOffer(est.suggestedFare);
      setKind('PRIVATE');
      setSeats(1);
      idempotencyKey.current = randomId();
      sentBody.current = null;
      setStep('offer');
      setTimeout(() => mapRef.current?.fitTo([pickup, dropPlace], 90), 300);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  async function findAuto() {
    if (!pickup || !drop) return;
    setBusy(true);
    setError(null);
    try {
      const where = { pickup: withLandmark(pickup), drop: withLandmark(drop) };
      const body = kind === 'SHARED' ? { ...where, rideType: 'SHARED' as const, seats } : { ...where, offeredFare: offer };
      // Same key only for the exact same request (a safe retry); a changed offer is a new request.
      const signature = JSON.stringify(body);
      if (sentBody.current !== null && sentBody.current !== signature) idempotencyKey.current = randomId();
      sentBody.current = signature;
      const ride = await api.rides.request(body, idempotencyKey.current);
      queryClient.setQueryData(queryKeys.activeRide, ride);
      router.replace(`/ride/${ride.id}`);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
      // The request may have reached the server before the connection dropped: if so, open that ride.
      void queryClient.invalidateQueries({ queryKey: queryKeys.activeRide });
    } finally {
      setBusy(false);
    }
  }

  /** A shortcut chip: move the map there and use its landmark. */
  function usePlace(place: { lat: number; lng: number; landmark: string | null }) {
    mapRef.current?.flyTo(place.lat, place.lng, 17);
    setCenter({ lat: place.lat, lng: place.lng });
    setLandmark(place.landmark ?? '');
  }

  /** "Save as Home / Work": the pin's current spot (+ the typed landmark). */
  async function savePlace(kind: SavedPlaceKind) {
    setSavingPlace(kind);
    setError(null);
    try {
      await api.passenger.savePlace(kind, { ...center, landmark: landmark.trim() || null });
      await queryClient.invalidateQueries({ queryKey: queryKeys.places });
      setPlaceNotice(t(kind === 'HOME' ? 'places.savedHome' : 'places.savedWork'));
      setTimeout(() => setPlaceNotice(null), 2500);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setSavingPlace(null);
    }
  }

  function back() {
    setError(null);
    if (step === 'offer') {
      setStep('drop');
      if (drop) mapRef.current?.flyTo(drop.lat, drop.lng, 17);
    } else if (step === 'drop') {
      setStep('pickup');
      if (pickup) mapRef.current?.flyTo(pickup.lat, pickup.lng, 17);
    }
  }

  const markers: MapMarker[] = [
    ...(pickup && step !== 'pickup' ? [{ id: 'pickup', kind: 'pickup' as const, lat: pickup.lat, lng: pickup.lng }] : []),
    ...(drop && step === 'offer' ? [{ id: 'drop', kind: 'drop' as const, lat: drop.lat, lng: drop.lng }] : []),
  ];
  const isPickup = step === 'pickup';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        initialCenter={NEPALGUNJ_CENTER}
        initialZoom={15}
        markers={markers}
        showCenterPin={step !== 'offer'}
        centerPinColor={step === 'drop' ? colors.drop : colors.pickup}
        onCenterChange={(lat, lng) => setCenter({ lat, lng })}
      />

      {/* Over the map: the logo, or "back" once a pin is set. Trips and Account are in the tabs. */}
      <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, padding: 16 }}>
        {step !== 'pickup' ? (
          <View style={[{ borderRadius: 24 }, shadow]}>
            <IconButton icon="arrow-left" onPress={back} label={t('common.back')} background={colors.card} color={colors.text} size={48} />
          </View>
        ) : (
          <BrandLogo size={48} style={shadow} />
        )}
      </SafeAreaView>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Sheet>
          {noLocation && isPickup && <Banner kind="info">{t('riderApp.home.noLocation')}</Banner>}
          {error && <Banner kind="error">{error}</Banner>}

          {step === 'offer' && estimate && pickup && drop ? (
            <>
              <PlaceTimeline
                pickup={describeTimeline(pickup, lang)}
                drop={describeTimeline(drop, lang)}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Chip icon="map-marker-distance" label={distance(estimate.distanceMeters)} />
                <Chip icon="clock-outline" label={minutes(estimate.durationSeconds)} />
                <Chip icon="cash" label={t('driverApp.ride.cash')} />
              </View>

              {/* Private or Shared (shared only when the fare rule is on) */}
              {estimate.shared && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <KindTab
                    selected={kind === 'PRIVATE'}
                    icon="rickshaw"
                    title={t('shared.private')}
                    hint={t('shared.privateHint')}
                    price={rupees(estimate.suggestedFare)}
                    onPress={() => setKind('PRIVATE')}
                  />
                  <KindTab
                    selected={kind === 'SHARED'}
                    icon="account-group"
                    title={t('shared.shared')}
                    hint={t('shared.sharedHint')}
                    price={t('shared.perSeat', { price: rupees(estimate.shared.perSeatFare) })}
                    onPress={() => setKind('SHARED')}
                  />
                </View>
              )}

              {kind === 'SHARED' && estimate.shared ? (
                <Stepper
                  label={t('shared.seats')}
                  value={String(seats)}
                  note={rupees(estimate.shared.perSeatFare * seats)}
                  footer={t('shared.fixedPrice')}
                  canLower={seats > 1}
                  canRaise={seats < estimate.shared.maxSeats}
                  onLower={() => setSeats(seats - 1)}
                  onRaise={() => setSeats(seats + 1)}
                />
              ) : (
                /* Lowering comes first: it is on the left and drawn stronger than raising. */
                <Stepper
                  label={t('riderApp.offer.title')}
                  value={rupees(offer)}
                  note={
                    offer < estimate.suggestedFare
                      ? t('riderApp.offer.below', { amount: rupees(estimate.suggestedFare - offer) })
                      : offer > estimate.suggestedFare
                        ? t('riderApp.offer.above', { amount: rupees(offer - estimate.suggestedFare) })
                        : t('riderApp.offer.atSuggested')
                  }
                  noteTone={offer < estimate.suggestedFare ? colors.primary : colors.subtle}
                  footer={t('riderApp.offer.range', { min: rupees(estimate.minFare), max: rupees(estimate.maxFare) })}
                  canLower={offer > estimate.minFare}
                  canRaise={offer < estimate.maxFare}
                  onLower={() => setOffer(Math.max(estimate.minFare, offer - PRICE_STEP))}
                  onRaise={() => setOffer(Math.min(estimate.maxFare, offer + PRICE_STEP))}
                  lowerLabel={t('riderApp.offer.lower')}
                  raiseLabel={t('riderApp.offer.raise')}
                  emphasizeLower
                />
              )}

              <BigButton
                icon={kind === 'SHARED' ? 'account-group' : 'rickshaw'}
                label={
                  kind === 'SHARED' && estimate.shared
                    ? t('shared.findShared', { price: rupees(estimate.shared.perSeatFare * seats) })
                    : t('riderApp.offer.findAuto', { price: rupees(offer) })
                }
                loading={busy}
                onPress={() => void findAuto()}
              />
            </>
          ) : (
            <>
              {/* The route-line marks: green dot = pickup, red square = drop. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 24, alignItems: 'center' }}>
                  <View style={{ width: 14, height: 14, borderRadius: isPickup ? 7 : 2, backgroundColor: isPickup ? colors.pickup : colors.drop }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 20, fontWeight: '600', color: colors.text }}>{isPickup ? t('riderApp.home.setPickup') : t('riderApp.home.setDrop')}</Text>
                  <Text style={{ fontSize: 14, color: colors.subtle, lineHeight: 20 }}>{t('riderApp.home.moveMapHint')}</Text>
                </View>
              </View>
              <PlaceShortcuts
                saved={places.data?.saved ?? []}
                recent={places.data?.recent ?? []}
                saving={savingPlace}
                onUse={usePlace}
                onSave={(kind) => void savePlace(kind)}
              />
              {placeNotice && <Banner kind="success">{placeNotice}</Banner>}
              <TextField
                label=""
                icon="map-marker-outline"
                placeholder={isPickup ? t('riderApp.home.landmarkPickup') : t('riderApp.home.landmarkDrop')}
                value={landmark}
                onChangeText={setLandmark}
                maxLength={120}
              />
              <BigButton
                icon="check"
                variant={isPickup ? 'primary' : 'dark'}
                label={isPickup ? t('riderApp.home.confirmPickup') : t('riderApp.home.confirmDrop')}
                loading={busy}
                onPress={() => void (isPickup ? confirmPickup() : confirmDrop())}
              />
            </>
          )}
        </Sheet>
      </KeyboardAvoidingView>
    </View>
  );
}

function describeTimeline(place: RidePlace, lang: 'ne' | 'en'): { title: string; subtitle?: string } {
  const d = describePlace(place, lang);
  return d.near ? { title: d.title, subtitle: d.near } : { title: d.title };
}

/** Send `landmark` only when the rider typed one. */
function withLandmark(place: RidePlace): { lat: number; lng: number; landmark?: string } {
  return { lat: place.lat, lng: place.lng, ...(place.landmark ? { landmark: place.landmark } : {}) };
}

/**
 * A big − value + control. `emphasizeLower` draws the − button stronger, because
 * passengers mostly want to offer less, not more.
 */
function Stepper(props: {
  label: string;
  value: string;
  note?: string;
  noteTone?: string;
  footer?: string;
  canLower: boolean;
  canRaise: boolean;
  onLower: () => void;
  onRaise: () => void;
  lowerLabel?: string;
  raiseLabel?: string;
  emphasizeLower?: boolean;
}) {
  return (
    <View style={{ backgroundColor: colors.raised, borderRadius: 16, padding: 16, gap: 8 }}>
      <Text style={{ fontSize: 15, color: colors.muted, textAlign: 'center' }}>{props.label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <StepButton icon="minus" strong={props.emphasizeLower} disabled={!props.canLower} onPress={props.onLower} label={props.lowerLabel} />
        <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
          <Text style={[{ fontSize: 40, fontWeight: '600', color: colors.text }, tabular]} numberOfLines={1} adjustsFontSizeToFit>
            {props.value}
          </Text>
          {props.note ? <Text style={[{ fontSize: 14, fontWeight: '500', color: props.noteTone ?? colors.subtle }, tabular]}>{props.note}</Text> : null}
        </View>
        <StepButton icon="plus" disabled={!props.canRaise} onPress={props.onRaise} label={props.raiseLabel} />
      </View>
      {props.footer ? <Text style={[{ fontSize: 13, color: colors.subtle, textAlign: 'center' }, tabular]}>{props.footer}</Text> : null}
    </View>
  );
}

function StepButton({ icon, onPress, disabled, strong, label }: { icon: 'minus' | 'plus'; onPress: () => void; disabled: boolean; strong?: boolean; label?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 60,
        height: 60,
        borderRadius: 30,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: strong ? colors.primary : colors.card,
        borderWidth: strong ? 0 : 1,
        borderColor: colors.border,
        opacity: disabled ? 0.3 : pressed ? 0.8 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <Icon name={icon} size={28} color={strong ? colors.white : colors.text} />
    </Pressable>
  );
}

/** "Private" / "Shared" choice card. */
function KindTab(props: { selected: boolean; icon: 'rickshaw' | 'account-group'; title: string; hint: string; price: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: props.selected }}
      style={{
        flex: 1,
        borderRadius: 12,
        padding: 12,
        gap: 4,
        borderWidth: 1.5,
        borderColor: props.selected ? colors.primary : colors.border,
        backgroundColor: props.selected ? colors.primaryLight : colors.card,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={props.icon} size={20} color={props.selected ? colors.primary : colors.subtle} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>{props.title}</Text>
      </View>
      <Text style={[{ fontSize: 15, fontWeight: '600', color: colors.text }, tabular]}>{props.price}</Text>
      <Text style={{ fontSize: 13, color: colors.subtle, lineHeight: 18 }} numberOfLines={2}>
        {props.hint}
      </Text>
    </Pressable>
  );
}

/**
 * One row of chips: Home, Work (or "+ Home" / "+ Work" to save the pin's spot),
 * then recent destinations. Scrolls sideways when there are many.
 */
function PlaceShortcuts(props: {
  saved: SavedPlace[];
  recent: RecentPlace[];
  saving: SavedPlaceKind | null;
  onUse: (place: { lat: number; lng: number; landmark: string | null }) => void;
  onSave: (kind: SavedPlaceKind) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const chip = (key: string, icon: 'home' | 'briefcase' | 'history' | 'plus', label: string, onPress: () => void, filled: boolean, busy = false) => (
    <Pressable
      key={key}
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: filled ? colors.primary : colors.border,
        backgroundColor: filled ? colors.primaryLight : colors.card,
        opacity: pressed || busy ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={16} color={filled ? colors.primaryDark : colors.subtle} />
      <Text style={{ fontSize: 14, fontWeight: '500', color: filled ? colors.primaryDark : colors.muted }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );

  const kinds: Array<{ kind: SavedPlaceKind; icon: 'home' | 'briefcase'; label: string; saveLabel: string }> = [
    { kind: 'HOME', icon: 'home', label: t('places.home'), saveLabel: t('places.saveHome') },
    { kind: 'WORK', icon: 'briefcase', label: t('places.work'), saveLabel: t('places.saveWork') },
  ];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {kinds.map(({ kind, icon, label, saveLabel }) => {
        const place = props.saved.find((p) => p.kind === kind);
        return place
          ? chip(kind, icon, label, () => props.onUse(place), true)
          : chip(kind, 'plus', saveLabel, () => props.onSave(kind), false, props.saving === kind);
      })}
      {props.recent.map((place, i) => chip(`recent-${i}`, 'history', describePlace(place, lang).title, () => props.onUse(place), false))}
    </ScrollView>
  );
}
