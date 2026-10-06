/**
 * Wallet: the rider's balance with AutoRide.
 *   − (red)   you owe AutoRide its commission on cash rides -> "Pay Rs X" (eSewa / Khalti)
 *   + (green) AutoRide owes you fares passengers paid online
 * Below: every change (commission, online fares, dues paid, cash settled, payouts).
 */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';
import type { OnlinePaymentMethod, WalletEntryView } from '@autoride/types';
import { Banner, BigButton, Body, colors, errorMessage, Loading, openCheckout, rupees, SectionHeader, shadow } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useWallet } from '@/lib/queries';
import { useOnReconnect } from '@/lib/realtime';

export default function WalletScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const wallet = useWallet();
  const [busy, setBusy] = useState<OnlinePaymentMethod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  useOnReconnect(() => void wallet.refetch());

  if (wallet.isLoading) return <Loading />;
  if (!wallet.data) return <Banner kind="error">{errorMessage(t, wallet.error)}</Banner>;
  const w = wallet.data;
  const owes = w.balance < 0;

  async function payDues(method: OnlinePaymentMethod) {
    setBusy(method);
    setError(null);
    try {
      const { checkoutUrl } = await api.payments.payDues(method);
      openCheckout(checkoutUrl);
      setOpened(true);
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(null);
    }
  }

  const header = (
    <View style={{ gap: 14, marginBottom: 4 }}>
      <View style={[{ backgroundColor: owes ? colors.danger : colors.primary, borderRadius: 22, padding: 20, gap: 4 }, shadow]}>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, fontWeight: '700' }}>
          {w.balance === 0 ? t('wallet.settled') : owes ? t('wallet.youOwe') : t('wallet.owedToYou')}
        </Text>
        <Text style={{ color: colors.white, fontSize: 40, fontWeight: '900' }}>{rupees(Math.abs(w.balance))}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>{t('wallet.maxDues', { max: rupees(w.maxDues) })}</Text>
      </View>

      {!w.canTakeRides && <Banner kind="error">{t('wallet.blocked', { amount: rupees(-w.balance) })}</Banner>}

      {owes && (
        <View style={{ gap: 10 }}>
          <BigButton icon="wallet" label={`${t('payment.esewa')} · ${t('wallet.payDues', { amount: rupees(-w.balance) })}`} loading={busy === 'ESEWA'} onPress={() => void payDues('ESEWA')} />
          <BigButton variant="dark" icon="wallet-outline" label={`${t('payment.khalti')} · ${t('wallet.payDues', { amount: rupees(-w.balance) })}`} loading={busy === 'KHALTI'} onPress={() => void payDues('KHALTI')} />
          {opened && (
            <BigButton
              variant="secondary"
              icon="refresh"
              label={t('payment.checking')}
              onPress={() => void queryClient.invalidateQueries({ queryKey: queryKeys.wallet })}
            />
          )}
        </View>
      )}
      {error && <Banner kind="error">{error}</Banner>}

      <Body muted>{t('wallet.commissionNote')}</Body>
      <SectionHeader title={t('wallet.history')} />
    </View>
  );

  return (
    <FlatList
      data={w.entries}
      keyExtractor={(e) => e.id}
      renderItem={({ item }) => <EntryRow entry={item} />}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <Body muted center>
          {t('wallet.empty')}
        </Body>
      }
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshing={wallet.isRefetching}
      onRefresh={() => void wallet.refetch()}
    />
  );
}

function EntryRow({ entry }: { entry: WalletEntryView }) {
  const { t } = useTranslation();
  const plus = entry.amount > 0;
  const when = new Date(entry.createdAt);
  return (
    <View style={[{ backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }, shadow]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{t(`wallet.types.${entry.type}`)}</Text>
        <Text style={{ fontSize: 12, color: colors.muted }}>
          {when.toLocaleDateString()} {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          {entry.note ? ` · ${entry.note}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontSize: 17, fontWeight: '900', color: plus ? colors.primary : colors.danger }}>
          {plus ? '+' : '−'}
          {rupees(Math.abs(entry.amount))}
        </Text>
        <Text style={{ fontSize: 11, color: colors.subtle }}>= {rupees(entry.balanceAfter)}</Text>
      </View>
    </View>
  );
}
