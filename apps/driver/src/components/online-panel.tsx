/**
 * The approved driver's home: header, ONLINE/OFFLINE control, today's numbers,
 * and incoming ride requests while online.
 * Going online = location permission -> current position -> tell the server -> start GPS.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Text, View } from 'react-native';
import type { DriverMeView } from '@autoride/types';
import { Banner, BigButton, Card, colors, errorMessage, Icon, LiveDot, rupees, SectionHeader, StatRow, StatTile, tabular, weight } from '@autoride/mobile-ui';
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
      <DriverHeader driver={driver} />

      <View style={{ paddingHorizontal: 16, gap: 16 }}>
        {/* The one control that matters most: online or offline. */}
        <Card style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <LiveDot on={online} size={14} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 20, fontWeight: weight.semibold, color: colors.text }}>
                {online ? t('driverApp.home.online') : t('driverApp.home.offline')}
              </Text>
              <Text style={{ fontSize: 15, color: colors.muted, lineHeight: 22 }}>
                {online ? t('driverApp.home.lookingForRides') : t('driverApp.home.offlineHint')}
              </Text>
            </View>
          </View>
          {online ? (
            <BigButton variant="secondary" icon="power" label={t('driverApp.home.goOffline')} loading={busy} onPress={() => void goOffline()} />
          ) : (
            <BigButton icon="power" label={t('driverApp.home.goOnline')} loading={busy} disabled={status.isLoading} onPress={() => void goOnline()} style={{ minHeight: 64 }} />
          )}
          {online && tracker.lastSentAt && (
            <Text style={[{ fontSize: 13, color: colors.subtle }, tabular]}>
              {t('driverApp.home.lastUpdate', { time: tracker.lastSentAt.toLocaleTimeString() })}
            </Text>
          )}
        </Card>

        {tracker.forcedOffline && <Banner kind="warning">{t('driverApp.home.wentOffline')}</Banner>}
        {online && tracker.mode === 'foreground' && <Banner kind="info">{t('driverApp.home.expoGoNote')}</Banner>}
        {error && <Banner kind="error">{error}</Banner>}
        {wallet.data && !wallet.data.canTakeRides && (
          <View style={{ gap: 8 }}>
            <Banner kind="error">{t('wallet.blocked', { amount: rupees(-wallet.data.balance) })}</Banner>
            <BigButton variant="danger" icon="wallet" label={t('wallet.payDues', { amount: rupees(-wallet.data.balance) })} onPress={() => router.push('/wallet')} />
          </View>
        )}
        {needsPermission && (
          <View style={{ gap: 8 }}>
            <Banner kind="error">{t('driverApp.home.locationNeeded')}</Banner>
            <BigButton variant="secondary" icon="cog" label={t('driverApp.home.openSettings')} onPress={() => void Linking.openSettings()} />
          </View>
        )}

        {online && (
          <>
            <SectionHeader title={t('driverApp.home.requestsTitle')} />
            <RideRequests />
          </>
        )}

        {/* Today's numbers; tap to open the Earnings tab. */}
        <SectionHeader
          title={t('driverApp.home.today')}
          right={
            <Pressable onPress={() => router.push('/earnings')} accessibilityRole="link" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: weight.medium, color: colors.primary }}>{t('earnings.title')}</Text>
              <Icon name="chevron-right" size={20} color={colors.primary} />
            </Pressable>
          }
        />
        <StatRow>
          <StatTile label={t('driverApp.home.earnings')} value={rupees(today.data?.earnings ?? 0)} emphasis />
          <StatTile label={t('driverApp.home.rides')} value={String(today.data?.rides ?? 0)} />
          <StatTile label={t('driverApp.home.rating')} value={driver.rating.toFixed(1)} />
        </StatRow>
      </View>
    </View>
  );
}
