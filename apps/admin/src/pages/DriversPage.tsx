/**
 * Driver list with status tabs and phone search. The status and search live in
 * the URL (?status=PENDING_REVIEW&phone=98...), so links and the back button work.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { DriverVerificationStatus } from '@autoride/types';
import { Icon } from '@/components/icons';
import { Badge, Button, Card, ErrorBox, FilterTabs, PageLoading, STATUS_COLORS } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime } from '@/lib/format';

const TABS = ['PENDING_REVIEW', 'PENDING_DOCUMENTS', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const;

export function DriversPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status = Object.values(DriverVerificationStatus).find((s) => s === statusParam);
  const phone = params.get('phone') ?? '';
  const [phoneInput, setPhoneInput] = useState(phone);

  const list = useInfiniteQuery({
    queryKey: ['admin', 'drivers', status ?? 'ALL', phone],
    queryFn: ({ pageParam }) =>
      api.admin.listDrivers({
        limit: 25,
        ...(status ? { status } : {}),
        ...(phone ? { phone } : {}),
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  function setFilter(next: { status?: string | null; phone?: string }) {
    const p = new URLSearchParams(params);
    if (next.status !== undefined) next.status ? p.set('status', next.status) : p.delete('status');
    if (next.phone !== undefined) next.phone ? p.set('phone', next.phone) : p.delete('phone');
    setParams(p);
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setFilter({ phone: phoneInput.trim() });
  }

  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight">{t('adminApp.drivers.title')}</h1>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs<string>
          value={status ?? null}
          onChange={(value) => setFilter({ status: value })}
          options={[{ value: null, label: t('adminApp.drivers.all') }, ...TABS.map((s) => ({ value: s as string, label: t(`driver.status.${s}`) }))]}
        />
        <form onSubmit={onSearch} className="flex w-full gap-2 sm:w-auto">
          <input
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder={t('adminApp.drivers.searchPhone')}
            className="w-full min-w-0 rounded-lg border sm:w-56 border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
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
            {rows.map((d) => (
              <li key={d.userId}>
                <button onClick={() => navigate(`/drivers/${d.userId}`)} className="flex w-full flex-col gap-1.5 px-4 py-3 text-left text-sm active:bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{d.name ?? '—'}</span>
                    <Badge color={STATUS_COLORS[d.verificationStatus]}>{t(`driver.status.${d.verificationStatus}`)}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 text-slate-600">
                    <span>{d.phone}</span>
                    <span className="font-mono text-[13px]">{d.plateNumber ?? '—'}</span>
                  </div>
                  <div className="text-xs text-slate-500">{t('adminApp.drivers.docCounts', d.documents)}</div>
                </button>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 [&_th]:font-normal">
              <tr>
                <th className="px-4 py-3">{t('adminApp.drivers.name')}</th>
                <th className="px-4 py-3">{t('adminApp.drivers.phone')}</th>
                <th className="px-4 py-3">{t('adminApp.drivers.plate')}</th>
                <th className="px-4 py-3">{t('adminApp.drivers.status')}</th>
                <th className="px-4 py-3">{t('adminApp.drivers.documents')}</th>
                <th className="px-4 py-3">{t('adminApp.drivers.submitted')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((d) => (
                <tr key={d.userId} onClick={() => navigate(`/drivers/${d.userId}`)} className="cursor-pointer hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{d.name ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{d.phone}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[13px]">{d.plateNumber ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge color={STATUS_COLORS[d.verificationStatus]}>{t(`driver.status.${d.verificationStatus}`)}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{t('adminApp.drivers.docCounts', d.documents)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(d.submittedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {rows.length === 0 && <div className="p-8 text-center text-slate-500">{t('adminApp.drivers.empty')}</div>}
        </Card>
      )}

      {list.hasNextPage && (
        <Button variant="secondary" className="self-center" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {t('adminApp.drivers.loadMore')}
        </Button>
      )}
    </div>
  );
}
