/** Pieces of the rider's ride screen: offer cards, the driver card, trip code, the end screen. */
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type PaymentMethod, RIDER_TAGS, type RideBidView, type RideDriverInfo, type RideView, type SubmitRatingRequest } from '@autoride/types';
import { Avatar, Banner, BigButton, colors, errorMessage, Icon, methodLabel, minutes, openCheckout, PaymentChooser, RatingCard, rupees, tabular, weight } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useMyRating } from '@/lib/queries';

const card = { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border } as const;

export function OfferCard({ offer, onAccept, busy }: { offer: RideBidView; onAccept: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={[card, { padding: 16, gap: 16 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={offer.driver.name} size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 17, fontWeight: weight.medium, color: colors.text, flexShrink: 1 }} numberOfLines={1}>
              {offer.driver.name ?? '—'}
            </Text>
            {offer.driver.verified && <Icon name="check-decagram" size={16} color={colors.primary} />}
          </View>
          <Text style={[{ fontSize: 14, color: colors.subtle }, tabular]}>
            {t('riderApp.ride.ratingShort', { rating: offer.driver.rating.toFixed(1) })} · {t('riderApp.searching.eta', { time: minutes(offer.etaSeconds) })}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={[{ fontSize: 24, fontWeight: weight.semibold, color: colors.text }, tabular]}>{rupees(offer.amount)}</Text>
          {offer.isCounterOffer && <Text style={{ fontSize: 12, color: colors.subtle }}>{t('riderApp.searching.counter')}</Text>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Plate plate={offer.driver.plateNumber} small />
        <BigButton label={t('riderApp.searching.accept')} onPress={onAccept} loading={busy} style={{ flex: 1, minHeight: 48 }} />
      </View>
    </View>
  );
}

/** The number plate as it looks on the auto (dark plate, white letters), so the passenger finds the right one. */
export function Plate({ plate, small }: { plate: string | null; small?: boolean }) {
  return (
    <View style={{ backgroundColor: colors.text, borderRadius: 6, paddingHorizontal: small ? 8 : 12, paddingVertical: small ? 4 : 6 }}>
      <Text style={[{ fontSize: small ? 13 : 17, fontWeight: weight.semibold, letterSpacing: 0.5, color: colors.white }, tabular]}>{plate ?? '—'}</Text>
    </View>
  );
}

export function DriverCard({ driver, price }: { driver: RideDriverInfo; price: number | null }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={driver.name} size={52} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 19, fontWeight: weight.medium, color: colors.text, flexShrink: 1 }} numberOfLines={1}>
              {driver.name ?? '—'}
            </Text>
            {driver.verified && <Icon name="check-decagram" size={18} color={colors.primary} />}
          </View>
          <Text style={[{ fontSize: 14, color: colors.subtle }, tabular]}>
            {t('riderApp.ride.ratingShort', { rating: driver.rating.toFixed(1) })}
            {driver.vehicleColor ? ` · ${driver.vehicleColor}` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ fontSize: 13, color: colors.subtle }}>{t('riderApp.ride.price')}</Text>
          <Text style={[{ fontSize: 22, fontWeight: weight.semibold, color: colors.text }, tabular]}>{rupees(price)}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Plate plate={driver.plateNumber} />
        <BigButton variant="secondary" icon="phone" label={t('riderApp.ride.call')} onPress={() => void Linking.openURL(`tel:${driver.phone}`)} style={{ flex: 1, minHeight: 48 }} />
      </View>
    </View>
  );
}

/** The code the passenger tells the rider at pickup. Big, spaced digits; nothing else competes. */
export function TripCode({ code }: { code: string }) {
  const { t } = useTranslation();
  return (
    <View style={[card, { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 14, color: colors.subtle }}>{t('riderApp.ride.yourCode')}</Text>
        <Text style={[{ fontSize: 34, fontWeight: weight.semibold, letterSpacing: 8, color: colors.text }, tabular]}>{code}</Text>
        <Text style={{ fontSize: 13, color: colors.subtle, lineHeight: 18 }}>{t('riderApp.ride.codeHint')}</Text>
      </View>
      <Icon name="key-variant" size={24} color={colors.subtle} />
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20, gap: 16 }}>
        {completed ? (
          <>
            <View style={[card, { padding: 24, alignItems: 'center', gap: 8 }]}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                <Icon name="check-bold" size={30} color={colors.white} />
              </View>
              <Text style={{ fontSize: 17, color: colors.muted }}>{t('riderApp.end.completed')}</Text>
              <Text style={[{ fontSize: 44, fontWeight: weight.semibold, color: colors.text }, tabular]}>{rupees(ride.agreedFare)}</Text>
              {ride.payment.paid ? (
                <Text style={{ fontSize: 15, color: colors.primary }}>{t('payment.paid')}</Text>
              ) : ride.payment.method === 'CASH' ? (
                <Text style={{ fontSize: 15, color: colors.muted, textAlign: 'center' }}>{t('riderApp.end.pay', { price: rupees(ride.agreedFare) })}</Text>
              ) : null}
            </View>
            {!ride.payment.paid && ride.payment.method !== 'CASH' && <RidePayment ride={ride} afterRide />}
            <RateTrip ride={ride} />
            <BigButton variant="secondary" icon="receipt" label={t('receipt.view')} onPress={() => router.push(`/receipt/${ride.id}`)} />
          </>
        ) : (
          <View style={[card, { padding: 24, alignItems: 'center', gap: 12 }]}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="rickshaw" size={28} color={colors.muted} />
            </View>
            <Text style={{ fontSize: 17, color: colors.text, textAlign: 'center', lineHeight: 24 }}>{messages[ride.status] ?? ride.status}</Text>
          </View>
        )}
        <BigButton icon="rickshaw" label={t('riderApp.end.bookAgain')} onPress={onDone} />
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
    <View style={[card, { padding: 16, gap: 12 }]}>
      {!afterRide && <PaymentChooser value={method} onChange={(m) => void choose(m)} />}
      {method !== 'CASH' && (
        <BigButton icon="lock-outline" label={t('payment.payWith', { price, method: methodLabel(t, method) })} loading={busy} onPress={() => void pay()} />
      )}
      {opened && <Banner kind="info">{t('payment.notPaidYet')}</Banner>}
      {error && <Banner kind="error">{error}</Banner>}
    </View>
  );
}
