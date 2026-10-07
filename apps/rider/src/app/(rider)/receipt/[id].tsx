/**
 * Receipt for a completed ride: route, distance, time, fare, how it was paid,
 * who drove. "Share receipt" sends it as text (WhatsApp, Viber, SMS…).
 * URL: /receipt/<rideId>
 */
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, Share, Text, View } from 'react-native';
import { Banner, BigButton, colors, describePlace, distance, errorMessage, Icon, Loading, methodLabel, minutes, nepalDateTime, PlaceTimeline, rupees, shadow } from '@autoride/mobile-ui';
import { Plate } from '@/components/ride-parts';
import { useRide } from '@/lib/queries';

export default function ReceiptScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const rideQuery = useRide(id);
  const ride = rideQuery.data;

  if (!ride) return rideQuery.isLoading ? <Loading /> : <Banner kind="error">{errorMessage(t, rideQuery.error)}</Banner>;

  const fare = ride.agreedFare;
  const when = ride.completedAt ?? ride.requestedAt;
  const from = describePlace(ride.pickup, lang);
  const to = describePlace(ride.drop, lang);
  const method = ride.payment.paid ? `${methodLabel(t, ride.payment.method)} · ${t('receipt.paid')}` : methodLabel(t, ride.payment.method);
  const shortId = ride.id.slice(0, 8).toUpperCase();
  const distanceText = distance(ride.distanceMeters);
  const durationText = minutes(ride.durationSeconds);
  const riderName = ride.driver?.name ?? '—';
  const plate = ride.driver?.plateNumber ?? '—';

  function share() {
    const message = t('receipt.shareText', {
      date: nepalDateTime(when, lang),
      from: from.title,
      to: to.title,
      distance: distanceText,
      duration: durationText,
      fare: rupees(fare),
      method,
      rider: riderName,
      plate,
      id: shortId,
    });
    void Share.share({ message }).catch(() => undefined);
  }

  const rows: Array<[string, string]> = [
    [t('receipt.date'), nepalDateTime(when, lang)],
    [t('receipt.distance'), distanceText],
    [t('receipt.duration'), durationText],
    [t('receipt.paidBy'), method],
    [t('receipt.rideId'), shortId],
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      {/* the "paper" */}
      <View style={[{ backgroundColor: colors.card, borderRadius: 22, overflow: 'hidden' }, shadow]}>
        <View style={{ backgroundColor: colors.primary, padding: 18, alignItems: 'center', gap: 4 }}>
          <Icon name="check-decagram" size={34} color={colors.white} />
          <Text style={{ color: colors.white, fontSize: 14, fontWeight: '700', opacity: 0.9 }}>{t('receipt.fare')}</Text>
          <Text style={{ color: colors.white, fontSize: 44, fontWeight: '900' }}>{rupees(fare)}</Text>
        </View>
        <View style={{ padding: 16, gap: 14 }}>
          <PlaceTimeline pickup={{ title: from.title, ...(from.near ? { subtitle: from.near } : {}) }} drop={{ title: to.title, ...(to.near ? { subtitle: to.near } : {}) }} />
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border }} />
          {rows.map(([label, value]) => (
            <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Text style={{ fontSize: 14, color: colors.muted }}>{label}</Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text, flexShrink: 1, textAlign: 'right' }}>{value}</Text>
            </View>
          ))}
          {ride.driver && (
            <>
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flexShrink: 1 }}>
                  <Text style={{ fontSize: 13, color: colors.muted }}>{t('receipt.rider')}</Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }} numberOfLines={2}>
                    {ride.driver.name ?? '—'}
                  </Text>
                </View>
                <Plate plate={ride.driver.plateNumber} small />
              </View>
            </>
          )}
          <Text style={{ fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 4 }}>{t('receipt.thanks')}</Text>
        </View>
      </View>

      <BigButton icon="share-variant" label={t('receipt.share')} onPress={share} />
    </ScrollView>
  );
}
