/** Help & support: my reports with the admin's replies. (Reports are sent from the Earnings ride list.) */
import { useTranslation } from 'react-i18next';
import { FlatList } from 'react-native';
import { Banner, EmptyState, errorMessage, Loading, TicketCard } from '@autoride/mobile-ui';
import { useMyTickets } from '@/lib/queries';

export default function SupportScreen() {
  const { t } = useTranslation();
  const tickets = useMyTickets();
  if (tickets.isLoading) return <Loading />;
  if (!tickets.data) return <Banner kind="error">{errorMessage(t, tickets.error)}</Banner>;
  return (
    <FlatList
      data={tickets.data}
      keyExtractor={(x) => x.id}
      renderItem={({ item }) => <TicketCard ticket={item} />}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshing={tickets.isFetching}
      onRefresh={() => void tickets.refetch()}
      ListEmptyComponent={<EmptyState icon="headset" title={t('support.emptyTitle')} hint={t('support.empty')} />}
    />
  );
}
