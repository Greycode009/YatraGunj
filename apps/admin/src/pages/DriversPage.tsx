/**
 * Driver list with status tabs and phone search. The status and search live in
 * the URL (?status=PENDING_REVIEW&phone=98...), so links and the back button work.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { DriverVerificationStatus } from '@autoride/types';
import { Badge, Button, Card, ErrorBox, PageLoading, STATUS_COLORS } from '@/components/ui';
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
  const tab = (value: string | null, label: string) => (
    <button
      key={label}
      onClick={() => setFilter({ status: value })}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${(status ?? null) === value ? 'bg-brand text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('adminApp.drivers.title')}</h1>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {tab(null, t('adminApp.drivers.all'))}
          {TABS.map((s) => tab(s, t(`driver.status.${s}`)))}
        </div>
        <form onSubmit={onSearch} className="flex gap-2">
          <input
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder={t('adminApp.drivers.searchPhone')}
            className="w-56 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <Button type="submit" variant="secondary">🔍</Button>
        </form>
      </div>

      {list.isLoading ? (
        <PageLoading />
      ) : list.error ? (
        <ErrorBox>{errorMessage(t, list.error)}</ErrorBox>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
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
                  <td className="px-4 py-3 font-semibold">{d.name ?? '—'}</td>
                  <td className="px-4 py-3">{d.phone}</td>
                  <td className="px-4 py-3 font-mono">{d.plateNumber ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge color={STATUS_COLORS[d.verificationStatus]}>{t(`driver.status.${d.verificationStatus}`)}</Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{t('adminApp.drivers.docCounts', d.documents)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(d.submittedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
