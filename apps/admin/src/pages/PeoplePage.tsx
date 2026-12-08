/**
 * Everyone who uses AutoRide: search by phone or name, filter passengers /
 * riders / admins / blocked. Filters live in the URL (?role=RIDER&q=98…).
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { Icon } from '@/components/icons';
import { Badge, Button, Card, ErrorBox, FilterTabs, PageLoading, Stars, STATUS_COLORS } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime } from '@/lib/format';

/** Tab value -> API filter. (RIDER = passenger, DRIVER = rider in the code.) */
const TABS = ['passengers', 'riders', 'admins', 'blocked'] as const;
type Tab = (typeof TABS)[number];
const TAB_FILTER: Record<Tab, { role?: 'RIDER' | 'DRIVER' | 'ADMIN'; status?: 'BLOCKED' }> = {
  passengers: { role: 'RIDER' },
  riders: { role: 'DRIVER' },
  admins: { role: 'ADMIN' },
  blocked: { status: 'BLOCKED' },
};

export function PeoplePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((x) => x === params.get('tab')) ?? null;
  const q = params.get('q') ?? '';
  const [input, setInput] = useState(q);

  const list = useInfiniteQuery({
    queryKey: ['admin', 'users', tab ?? 'all', q],
    queryFn: ({ pageParam }) =>
      api.admin.listUsers({ limit: 30, ...(tab ? TAB_FILTER[tab] : {}), ...(q ? { q } : {}), ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  function setParam(key: string, value: string | null) {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p);
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setParam('q', input.trim() || null);
  }

  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight">{t('adminApp.people.title')}</h1>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs<Tab>
          value={tab}
          onChange={(v) => setParam('tab', v)}
          options={[{ value: null, label: t('adminApp.people.all') }, ...TABS.map((x) => ({ value: x, label: t(`adminApp.people.${x}`) }))]}
        />
        <form onSubmit={onSearch} className="flex w-full gap-2 sm:w-auto">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('adminApp.people.search')}
            className="w-full min-w-0 rounded-lg border sm:w-64 border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <Button type="submit" variant="secondary" aria-label="Search">
            <Icon name="search" size={16} />
          </Button>
        </form>
      </div>

      {list.isLoading ? (
        <PageLoading />
      ) : list.error ? (
        <ErrorBox>{errorMessage(t, list.error)}</ErrorBox>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-slate-100 md:hidden">
            {rows.map((u) => (
              <li key={u.userId}>
                <button onClick={() => navigate(`/people/${u.userId}`)} className="flex w-full flex-col gap-1.5 px-4 py-3 text-left text-sm active:bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{u.name ?? '—'}</span>
                    <div className="flex flex-wrap justify-end gap-1">
                      {u.status === 'BLOCKED' && <Badge color="red">{t('adminApp.people.blocked')}</Badge>}
                      {u.roles.map((r) => (
                        <Badge key={r} color={r === 'ADMIN' ? 'blue' : 'gray'}>
                          {t(`adminApp.people.role${r}`)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="text-slate-600">{u.phone}</div>
                  <div className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                    {u.passenger && <span>{t('adminApp.people.passengerStats')}: {u.passenger.ratingAvg.toFixed(1)} · {t('adminApp.people.rideCount', { count: u.passenger.totalRides })}</span>}
                    {u.rider && <span>{t('adminApp.people.riderStats')}: {u.rider.ratingAvg.toFixed(1)} · {t('adminApp.people.rideCount', { count: u.rider.totalRides })}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 [&_th]:font-normal">
              <tr>
                <th className="px-4 py-3">{t('adminApp.people.name')}</th>
                <th className="px-4 py-3">{t('adminApp.people.phone')}</th>
                <th className="px-4 py-3">{t('adminApp.people.roles')}</th>
                <th className="px-4 py-3">{t('adminApp.people.passengerStats')}</th>
                <th className="px-4 py-3">{t('adminApp.people.riderStats')}</th>
                <th className="px-4 py-3">{t('adminApp.people.joined')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((u) => (
                <tr key={u.userId} onClick={() => navigate(`/people/${u.userId}`)} className="cursor-pointer hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">
                    {u.name ?? '—'} {u.status === 'BLOCKED' && <Badge color="red">{t('adminApp.people.blocked')}</Badge>}
                  </td>
                  <td className="px-4 py-3">{u.phone}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.map((r) => (
                        <Badge key={r} color={r === 'ADMIN' ? 'blue' : 'gray'}>
                          {t(`adminApp.people.role${r}`)}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {u.passenger ? (
                      <>
                        <Stars value={u.passenger.ratingAvg} />
                        <div className="text-xs text-slate-500">{t('adminApp.people.rideCount', { count: u.passenger.totalRides })}</div>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.rider ? (
                      <>
                        <Badge color={STATUS_COLORS[u.rider.verificationStatus]}>{t(`driver.status.${u.rider.verificationStatus}`)}</Badge>
                        <div className="text-xs text-slate-500">
                          {u.rider.ratingAvg.toFixed(1)} · {t('adminApp.people.rideCount', { count: u.rider.totalRides })}
                        </div>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {rows.length === 0 && <div className="p-8 text-center text-slate-500">{t('adminApp.people.empty')}</div>}
        </Card>
      )}

      {list.hasNextPage && (
        <Button variant="secondary" className="self-center" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {t('adminApp.rides.loadMore')}
        </Button>
      )}
    </div>
  );
}
