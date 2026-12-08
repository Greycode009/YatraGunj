/**
 * All rides, newest first. Filters (tab + date range) live in the URL
 * (?group=cancelled&from=2026-10-01&to=2026-10-04) so links and Back work.
 * The "Live" tab refreshes itself every 10 seconds.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { RideTable } from '@/components/RideTable';
import { Button, ErrorBox, FilterTabs, PageLoading } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/format';

const GROUPS = ['active', 'completed', 'cancelled', 'unmatched'] as const;
type Group = (typeof GROUPS)[number];

export function RidesPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const group = GROUPS.find((g) => g === params.get('group')) ?? null;
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  const list = useInfiniteQuery({
    queryKey: ['admin', 'rides', group ?? 'all', from, to],
    queryFn: ({ pageParam }) =>
      api.admin.listRides({
        limit: 30,
        ...(group ? { group } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: group === 'active' ? 10_000 : false,
  });

  function setParam(key: string, value: string | null) {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p);
  }

  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const dateInput = 'rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand';

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight">{t('adminApp.rides.title')}</h1>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs<Group>
          value={group}
          onChange={(g) => setParam('group', g)}
          options={[{ value: null, label: t('adminApp.rides.all') }, ...GROUPS.map((g) => ({ value: g, label: t(`adminApp.rides.${g}`) }))]}
        />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5 text-slate-600">
            {t('adminApp.rides.from')}
            <input type="date" value={from} onChange={(e) => setParam('from', e.target.value || null)} className={dateInput} />
          </label>
          <label className="flex items-center gap-1.5 text-slate-600">
            {t('adminApp.rides.to')}
            <input type="date" value={to} onChange={(e) => setParam('to', e.target.value || null)} className={dateInput} />
          </label>
          {(from || to) && (
            <Button
              variant="ghost"
              onClick={() => {
                const p = new URLSearchParams(params);
                p.delete('from');
                p.delete('to');
                setParams(p);
              }}
            >
              {t('adminApp.rides.clear')}
            </Button>
          )}
        </div>
      </div>

      {list.isLoading ? (
        <PageLoading />
      ) : list.error ? (
        <ErrorBox>{errorMessage(t, list.error)}</ErrorBox>
      ) : (
        <RideTable rides={rows} emptyText={t('adminApp.rides.empty')} />
      )}

      {list.hasNextPage && (
        <Button variant="secondary" className="self-center" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {t('adminApp.rides.loadMore')}
        </Button>
      )}
    </div>
  );
}
