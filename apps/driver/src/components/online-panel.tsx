/**
 * The approved driver's home: header, ONLINE/OFFLINE control, today's numbers,
 * and incoming ride requests while online.
 * Going online = location permission -> current position -> tell the server -> start GPS.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import type { DriverMeView } from '@autoride/types';
import { Banner, BigButton, Card, colors, errorMessage, Icon, PulseRing, rupees, SectionHeader, shadow, StatTile } from '@autoride/mobile-ui';
import { DriverHeader } from '@/components/driver-header';
import { RideRequests } from '@/components/ride-requests';
import { api } from '@/lib/api';
import {
  clearForcedOffline,
  getCurrentPosition,
  isBackgroundTrackingRunning,
  requestLocationPermission,
  startTracking,
  stopTracking,
  useTracker,
} from '@/lib/location';
import { queryKeys, useOnlineStatus, useTodayStats, useWallet } from '@/lib/queries';

export function OnlinePanel({ driver }: { driver: DriverMeView }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const status = useOnlineStatus(true);
  const today = useTodayStats(true);
  const wallet = useWallet();
  const tracker = useTracker();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);

  const online = !tracker.forcedOffline && (status.data?.online ?? false);

  // Keep the phone and the server in agreement (e.g. after the app was closed and reopened).
  useEffect(() => {
    if (!status.data) return;
    void (async () => {
      if (status.data.online && tracker.mode === 'off') {
        await startTracking().catch(() => undefined);
      } else if (!status.data.online && (await isBackgroundTrackingRunning())) {
        await stopTracking();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.data?.online]);

  // The tracker noticed the server put us offline (GPS stale / suspended) -> refresh status.
  useEffect(() => {
    if (tracker.forcedOffline) void queryClient.invalidateQueries({ queryKey: queryKeys.onlineStatus });
  }, [tracker.forcedOffline, queryClient]);

  async function goOnline() {
    setBusy(true);
    setError(null);
    setNeedsPermission(false);
    try {
      if (!(await requestLocationPermission())) {
        setNeedsPermission(true);
        return;
      }
      const position = await getCurrentPosition();
      await api.location.goOnline(position);
      clearForcedOffline();
      await startTracking();
      await queryClient.invalidateQueries({ queryKey: queryKeys.onlineStatus });
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  async function goOffline() {
    setBusy(true);
    setError(null);
    try {
      await stopTracking();
      await api.location.goOffline();
      await queryClient.invalidateQueries({ queryKey: queryKeys.onlineStatus });
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 16, paddingBottom: 24 }}>
      <DriverHeader driver={driver} online={status.isLoading ? null : online} />

      <View style={{ paddingHorizontal: 16, gap: 16, marginTop: -6 }}>
        {online ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10 }}>
            <PulseRing size={38} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 18, fontWeight: '900', color: colors.primary }}>{t('driverApp.home.online')}</Text>
              <Text style={{ fontSize: 14, color: colors.muted }}>{t('driverApp.home.lookingForRides')}</Text>
              {tracker.lastSentAt && (
                <Text style={{ fontSize: 12, color: colors.subtle }}>
                  {t('driverApp.home.lastUpdate', { time: tracker.lastSentAt.toLocaleTimeString() })}
                </Text>
              )}
            </View>
            <Pressable
              onPress={() => void goOffline()}
              disabled={busy}
              style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 2, borderColor: colors.dangerBg }}
            >
              {busy ? <ActivityIndicator color={colors.danger} /> : <Text style={{ color: colors.danger, fontWeight: '800' }}>{t('driverApp.home.goOffline')}</Text>}
            </Pressable>
          </Card>
        ) : (
          <Pressable
            onPress={() => void goOnline()}
            disabled={busy || status.isLoading}
            accessibilityRole="button"
            style={({ pressed }) => [
              {
                backgroundColor: colors.primary,
                borderRadius: 24,
                padding: 18,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                opacity: busy ? 0.6 : pressed ? 0.9 : 1,
              },
              shadow,
            ]}
          >
            <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
              {busy ? <ActivityIndicator color={colors.white} /> : <Icon name="power" size={34} color={colors.white} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.white, fontSize: 24, fontWeight: '900' }}>{t('driverApp.home.goOnline')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14 }}>{t('driverApp.home.tapToStart')}</Text>
            </View>
            <Icon name="chevron-right" size={30} color={colors.white} />
          </Pressable>
        )}

        {tracker.forcedOffline && <Banner kind="warning">{t('driverApp.home.wentOffline')}</Banner>}
        {online && tracker.mode === 'foreground' && <Banner kind="info">{t('driverApp.home.expoGoNote')}</Banner>}
        {error && <Banner kind="error">{error}</Banner>}
        {wallet.data && !wallet.data.canTakeRides && (
          <View style={{ gap: 10 }}>
            <Banner kind="error">{t('wallet.blocked', { amount: rupees(-wallet.data.balance) })}</Banner>
            <BigButton variant="danger" icon="wallet" label={t('wallet.payDues', { amount: rupees(-wallet.data.balance) })} onPress={() => router.push('/wallet')} />
          </View>
        )}
        {needsPermission && (
          <View style={{ gap: 10 }}>
            <Banner kind="error">{t('driverApp.home.locationNeeded')}</Banner>
            <BigButton variant="secondary" icon="cog" label={t('driverApp.home.openSettings')} onPress={() => void Linking.openSettings()} />
          </View>
        )}

        {/* Tap the numbers to open the Earnings screen */}
        <Pressable onPress={() => router.push('/earnings')} accessibilityRole="button" accessibilityLabel={t('earnings.title')} style={{ flexDirection: 'row', gap: 10 }}>
          <StatTile icon="cash-multiple" label={t('driverApp.home.earnings')} value={rupees(today.data?.earnings ?? 0)} />
          <StatTile icon="rickshaw" label={t('driverApp.home.rides')} value={String(today.data?.rides ?? 0)} tone={colors.info} />
          <StatTile icon="star" label={t('driverApp.home.rating')} value={driver.rating.toFixed(1)} tone={colors.accent} />
        </Pressable>

        {online && (
          <>
            <SectionHeader title={t('driverApp.home.requestsTitle')} />
            <RideRequests />
          </>
        )}
      </View>
    </View>
  );
}
