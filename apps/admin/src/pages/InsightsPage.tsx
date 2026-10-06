/**
 * Insights: who cancels (and why), who is on a cancellation break,
 * lowest-rated riders/passengers, and the latest bad ratings.
 */
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { AdminPerson } from '@autoride/types';
import { cancelReasonLabel } from '@/components/RideTable';
import { Badge, Card, ErrorBox, FilterTabs, PageLoading, Stars, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime } from '@/lib/format';

const PERIODS = ['1', '7', '30'] as const;

export function InsightsPage() {
  const { t } = useTranslation();
  const [days, setDays] = useState<(typeof PERIODS)[number]>('7');
  const cancels = useQuery({ queryKey: ['admin', 'insights', 'cancellations', days], queryFn: () => api.admin.cancellationInsights(Number(days)) });
  const ratings = useQuery({ queryKey: ['admin', 'insights', 'ratings'], queryFn: api.admin.ratingInsights });
  const side = (s: 'RIDER' | 'DRIVER') => t(s === 'RIDER' ? 'adminApp.people.roleRIDER' : 'adminApp.people.roleDRIVER');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('adminApp.insights.title')}</h1>
        <FilterTabs value={days} onChange={(v) => v && setDays(v)} options={PERIODS.map((d) => ({ value: d, label: t('adminApp.insights.period', { days: d }) }))} />
      </div>

      {/* ---------------- cancellations ---------------- */}
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">{t('adminApp.insights.cancellations')}</h2>
        {cancels.isLoading ? (
          <PageLoading />
        ) : !cancels.data ? (
          <ErrorBox>{errorMessage(t, cancels.error)}</ErrorBox>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <Stat label={t('adminApp.insights.byPassenger')} value={cancels.data.totals.byPassenger} />
              <Stat label={t('adminApp.insights.byRider')} value={cancels.data.totals.byRider} />
              <Stat label={t('adminApp.insights.byAdmin')} value={cancels.data.totals.byAdmin} />
              <Stat label={t('adminApp.insights.counted')} value={cancels.data.totals.counted} accent="text-red-600" />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card>
                <h3 className="mb-3 font-bold">{t('adminApp.insights.reasons')}</h3>
                {cancels.data.byReason.length === 0 ? (
                  <p className="text-sm text-slate-500">{t('adminApp.insights.none')}</p>
                ) : (
                  <ul className="flex flex-col gap-2 text-sm">
                    {cancels.data.byReason.map((r) => {
                      const max = cancels.data.byReason[0]?.count ?? 1;
                      return (
                        <li key={`${r.side}-${r.reason}`}>
                          <div className="flex justify-between gap-2">
                            <span>
                              {cancelReasonLabel(t, r.reason)} <span className="text-xs text-slate-500">({side(r.side)})</span>
                            </span>
                            <span className="font-bold">{r.count}</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded bg-slate-100">
                            <div className="h-1.5 rounded bg-red-400" style={{ width: `${(r.count / max) * 100}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              <Card>
                <h3 className="mb-3 font-bold">{t('adminApp.insights.topCancellers')}</h3>
                <PeopleList
                  empty={t('adminApp.insights.none')}
                  rows={cancels.data.top.map((p) => ({ person: p, left: side(p.side), right: <span className="font-bold text-red-600">{p.counted}</span> }))}
                />
              </Card>

              <Card>
                <h3 className="mb-3 font-bold">{t('adminApp.insights.onBreak')}</h3>
                <PeopleList
                  empty={t('adminApp.insights.none')}
                  rows={cancels.data.onBreak.map((p) => ({
                    person: p,
                    left: side(p.side),
                    right: <span className="text-xs text-slate-600">{t('adminApp.insights.until', { time: formatDateTime(p.until) })}</span>,
                  }))}
                />
              </Card>
            </div>
          </>
        )}
      </section>

      {/* ---------------- ratings ---------------- */}
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">{t('adminApp.insights.ratings')}</h2>
        {ratings.isLoading ? (
          <PageLoading />
        ) : !ratings.data ? (
          <ErrorBox>{errorMessage(t, ratings.error)}</ErrorBox>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card>
              <h3 className="mb-3 font-bold">{t('adminApp.insights.lowestRiders')}</h3>
              <PeopleList
                empty={t('adminApp.insights.none')}
                rows={ratings.data.lowestRiders.map((p) => ({ person: p, left: t('adminApp.insights.ratingCount', { count: p.ratingCount }), right: <Score value={p.ratingAvg} /> }))}
              />
            </Card>
            <Card>
              <h3 className="mb-3 font-bold">{t('adminApp.insights.lowestPassengers')}</h3>
              <PeopleList
                empty={t('adminApp.insights.none')}
                rows={ratings.data.lowestPassengers.map((p) => ({ person: p, left: t('adminApp.insights.ratingCount', { count: p.ratingCount }), right: <Score value={p.ratingAvg} /> }))}
              />
            </Card>
            <Card>
              <h3 className="mb-3 font-bold">{t('adminApp.insights.recentLow')}</h3>
              {ratings.data.recentLow.length === 0 ? (
                <p className="text-sm text-slate-500">{t('adminApp.insights.none')}</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {ratings.data.recentLow.map((r) => (
                    <li key={`${r.rideId}-${r.rater.userId}`} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <Stars value={r.score} />
                        <Link to={`/rides/${r.rideId}`} className="text-xs text-slate-500 hover:underline">
                          {formatDateTime(r.createdAt)} →
                        </Link>
                      </div>
                      <div className="text-slate-700">
                        {t('adminApp.insights.gaveTo', { rater: r.rater.name ?? r.rater.phone, ratee: r.ratee.name ?? r.ratee.phone })}
                      </div>
                      {r.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.tags.map((tag) => (
                            <Badge key={tag} color="red">
                              {t(`rating.tags.${tag}`, { defaultValue: tag })}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {r.comment && <p className="mt-1 text-slate-600">“{r.comment}”</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </section>
    </div>
  );
}

function Score({ value }: { value: number }) {
  return <span className={`font-bold ${value < 4 ? 'text-red-600' : 'text-slate-900'}`}>★ {value.toFixed(1)}</span>;
}

function PeopleList({ rows, empty }: { rows: Array<{ person: AdminPerson; left: string; right: ReactNode }>; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {rows.map(({ person, left, right }) => (
        <li key={`${person.userId}-${left}`} className="flex items-center justify-between gap-2 py-2">
          <div>
            <Link to={`/people/${person.userId}`} className="font-semibold hover:underline">
              {person.name ?? person.phone}
            </Link>
            <div className="text-xs text-slate-500">
              {person.phone} · {left}
            </div>
          </div>
          {right}
        </li>
      ))}
    </ul>
  );
}
