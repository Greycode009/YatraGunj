/** Pieces of the rider's ride screen: offer cards, the driver card, trip code, the end screen. */
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type PaymentMethod, RIDER_TAGS, type RideBidView, type RideDriverInfo, type RideView, type SubmitRatingRequest } from '@autoride/types';
import { Avatar, Banner, BigButton, Chip, colors, errorMessage, Icon, methodLabel, minutes, openCheckout, PaymentChooser, RatingCard, rupees, shadow } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useMyRating } from '@/lib/queries';

export function OfferCard({ offer, onAccept, busy }: { offer: RideBidView; onAccept: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={[{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 12, borderWidth: 1, borderColor: colors.border }, shadow]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={offer.driver.name} size={46} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 17, fontWeight: '900', color: colors.text }} numberOfLines={1}>
              {offer.driver.name ?? '—'}
            </Text>
            {offer.driver.verified && <Icon name="check-decagram" size={18} color={colors.info} />}
          </View>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Chip icon="star" label={offer.driver.rating.toFixed(1)} tone="yellow" />
            <Chip icon="clock-outline" label={t('riderApp.searching.eta', { time: minutes(offer.etaSeconds) })} />
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 26, fontWeight: '900', color: colors.text }}>{rupees(offer.amount)}</Text>
          {offer.isCounterOffer && <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning }}>{t('riderApp.searching.counter')}</Text>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Plate plate={offer.driver.plateNumber} small />
        <BigButton label={t('riderApp.searching.accept')} icon="check-bold" onPress={onAccept} loading={busy} style={{ flex: 1, minHeight: 48 }} />
      </View>
    </View>
  );
}

/** Number plate drawn like a real plate, so the rider finds the right auto. */
export function Plate({ plate, small }: { plate: string | null; small?: boolean }) {
  return (
    <View style={{ borderWidth: 2.5, borderColor: colors.text, borderRadius: 8, paddingHorizontal: small ? 8 : 12, paddingVertical: small ? 3 : 5, backgroundColor: '#FFF8E1' }}>
      <Text style={{ fontSize: small ? 13 : 19, fontWeight: '900', letterSpacing: 0.5, color: colors.text }}>{plate ?? '—'}</Text>
    </View>
  );
}

export function DriverCard({ driver, price }: { driver: RideDriverInfo; price: number | null }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={driver.name} size={54} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 19, fontWeight: '900', color: colors.text }} numberOfLines={1}>
            {driver.name ?? '—'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Chip icon="star" label={driver.rating.toFixed(1)} tone="yellow" />
            {driver.verified && <Chip icon="check-decagram" label={t('riderApp.ride.verified')} tone="blue" />}
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.muted }}>{t('riderApp.ride.price')}</Text>
          <Text style={{ fontSize: 24, fontWeight: '900', color: colors.primary }}>{rupees(price)}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Plate plate={driver.plateNumber} />
        {driver.vehicleColor ? <Chip icon="palette-outline" label={driver.vehicleColor} /> : null}
      </View>
      <BigButton variant="secondary" icon="phone" label={t('riderApp.ride.call')} onPress={() => void Linking.openURL(`tel:${driver.phone}`)} style={{ minHeight: 52 }} />
    </View>
  );
}

export function TripCode({ code }: { code: string }) {
  const { t } = useTranslation();
  return (
    <View style={{ backgroundColor: colors.accentLight, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 2, borderColor: colors.accent }}>
      <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="key-variant" size={26} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, color: '#7A5A00', fontWeight: '800' }}>{t('riderApp.ride.yourCode')}</Text>
        <Text style={{ fontSize: 34, fontWeight: '900', letterSpacing: 10, color: colors.text }}>{code}</Text>
        <Text style={{ fontSize: 12, color: '#7A5A00' }}>{t('riderApp.ride.codeHint')}</Text>
      </View>
    </View>
  );
}

/** After the ride: pay cash, or why it didn't happen. */
export function RideEnd({ ride, onDone }: { ride: RideView; onDone: () => void }) {
  const { t } = useTranslation();
  const messages: Record<string, string> = {
    NO_DRIVER_FOUND: t('riderApp.end.noDriver'),
    EXPIRED: t('riderApp.end.expired'),
    CANCELLED_BY_DRIVER: t('riderApp.end.cancelledByDriver'),
    CANCELLED_BY_ADMIN: t('riderApp.end.cancelledByAdmin'),
    CANCELLED_BY_RIDER: t('riderApp.end.cancelledByYou'),
  };
  const completed = ride.status === 'COMPLETED';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: completed ? colors.primary : colors.background }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 22 }}>
        <View style={{ alignSelf: 'center', width: 96, height: 96, borderRadius: 48, backgroundColor: completed ? 'rgba(255,255,255,0.2)' : colors.warningBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={completed ? 'check-bold' : 'rickshaw'} size={56} color={completed ? colors.white : colors.warning} />
        </View>
        {completed ? (
          <>
            <View style={[{ backgroundColor: colors.card, borderRadius: 24, padding: 22, alignItems: 'center', gap: 6 }, shadow]}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.muted }}>{t('riderApp.end.completed')}</Text>
              <Text style={{ fontSize: 46, fontWeight: '900', color: colors.text }}>{rupees(ride.agreedFare)}</Text>
              {ride.payment.paid ? (
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.primary }}>{t('payment.paid')}</Text>
              ) : ride.payment.method === 'CASH' ? (
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.primary }}>{t('riderApp.end.pay', { price: rupees(ride.agreedFare) })}</Text>
              ) : null}
            </View>
            {!ride.payment.paid && ride.payment.method !== 'CASH' && <RidePayment ride={ride} afterRide />}
            <RateTrip ride={ride} />
            <BigButton variant="secondary" icon="receipt" label={t('receipt.view')} onPress={() => router.push(`/receipt/${ride.id}`)} style={{ minHeight: 50 }} />
          </>
        ) : (
          <Banner kind="warning">{messages[ride.status] ?? ride.status}</Banner>
        )}
        <BigButton variant={completed ? 'accent' : 'primary'} icon="rickshaw" label={t('riderApp.end.bookAgain')} onPress={onDone} />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Stars for the rider after a finished trip (once; "Skip" just hides it). */
function RateTrip({ ride }: { ride: RideView }) {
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
      title={t('rating.titlePassenger')}
      name={ride.driver?.name ?? null}
      tags={RIDER_TAGS}
      busy={busy}
      error={error}
      onSubmit={(input) => void submit(input)}
      onSkip={() => setSkipped(true)}
    />
  );
}

/**
 * Paying for the ride: choose Cash / eSewa / Khalti during the ride, and pay
 * online with one tap (the payment page opens in the browser). The ride
 * updates live once eSewa/Khalti confirm.
 */
export function RidePayment({ ride, afterRide = false }: { ride: RideView; afterRide?: boolean }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const method = ride.payment.method;
  const price = rupees(ride.agreedFare);

  if (ride.payment.paid) return <Banner kind="success">{t('payment.paid')}</Banner>;

  async function choose(next: PaymentMethod) {
    setError(null);
    // show it right away; the server confirms (and tells the rider)
    queryClient.setQueryData<RideView>(queryKeys.ride(ride.id), (r) => (r ? { ...r, payment: { ...r.payment, method: next } } : r));
    await api.payments.setMethod(ride.id, next).catch((err: unknown) => {
      setError(errorMessage(t, err));
      void queryClient.invalidateQueries({ queryKey: queryKeys.ride(ride.id) });
    });
  }

  async function pay() {
    if (method === 'CASH') return;
    setBusy(true);
    setError(null);
    try {
      const { checkoutUrl } = await api.payments.payRide(ride.id, method);
      openCheckout(checkoutUrl);
      setOpened(true);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 10 }, afterRide ? shadow : null]}>
      {!afterRide && <PaymentChooser value={method} onChange={(m) => void choose(m)} />}
      {method !== 'CASH' && (
        <BigButton icon="lock-outline" label={t('payment.payWith', { price, method: methodLabel(t, method) })} loading={busy} onPress={() => void pay()} />
      )}
      {opened && <Banner kind="info">{t('payment.notPaidYet')}</Banner>}
      {error && <Banner kind="error">{error}</Banner>}
    </View>
  );
}
