/**
 * Dashboard: what's happening now, today's numbers, a 7-day chart, and riders
 * by status. Every card links to the page with the details. Refreshes every 15 s.
 */
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { type AdminDayStats, DriverVerificationStatus } from '@autoride/types';
import { Badge, Card, ErrorBox, PageLoading, Stat, STATUS_COLORS } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, rupees, shortDay } from '@/lib/format';

export function DashboardPage() {
  const { t } = useTranslation();
  const overview = useQuery({ queryKey: ['admin', 'overview'], queryFn: api.admin.overview, refetchInterval: 15_000 });

  if (overview.isLoading) return <PageLoading />;
  if (!overview.data) return <ErrorBox>{errorMessage(t, overview.error)}</ErrorBox>;
  const data = overview.data;
  const today = data.today;
  const finished = today.completed + today.cancelled + today.unmatched;
  const completionRate = finished > 0 ? Math.round((today.completed / finished) * 100) : null;

  const now = [
    ...(data.openSos > 0 ? [{ label: t('adminApp.dashboard.openSos'), value: data.openSos, link: '/sos', accent: 'text-red-600' }] : []),
    { label: t('adminApp.dashboard.activeRides'), value: data.activeRides, link: '/rides?group=active', accent: 'text-amber-600' },
    { label: t('adminApp.dashboard.onlineNow'), value: data.onlineNow, link: '/map', accent: 'text-brand' },
    { label: t('adminApp.dashboard.pendingReview'), value: data.drivers.PENDING_REVIEW, link: '/drivers?status=PENDING_REVIEW', accent: 'text-amber-600' },
    { label: t('adminApp.dashboard.riders'), value: data.ridersTotal, link: '/people?tab=passengers', accent: 'text-slate-900' },
  ];
  const todayCards = [
    { label: t('adminApp.dashboard.requested'), value: today.requested, link: '/rides', accent: 'text-slate-900' },
    { label: t('adminApp.dashboard.completed'), value: today.completed, link: '/rides?group=completed', accent: 'text-brand' },
    { label: t('adminApp.dashboard.cancelled'), value: today.cancelled, link: '/rides?group=cancelled', accent: 'text-red-600' },
    { label: t('adminApp.dashboard.unmatched'), value: today.unmatched, link: '/rides?group=unmatched', accent: 'text-slate-500' },
    { label: t('adminApp.dashboard.fares'), value: rupees(today.fares), link: '/rides?group=completed', accent: 'text-brand' },
    { label: t('adminApp.dashboard.commission'), value: rupees(today.commission), link: '/rides?group=completed', accent: 'text-brand' },
    { label: t('adminApp.dashboard.onlinePaid'), value: rupees(today.onlinePaid), link: '/rides?group=completed', accent: 'text-blue-700' },
  ];
  const withDate = (link: string) => `${link}${link.includes('?') ? '&' : '?'}from=${today.date}&to=${today.date}`;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">{t('adminApp.nav.dashboard')}</h1>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {now.map((s) => (
          <Link key={s.label} to={s.link} className="transition hover:opacity-90">
            <Stat label={s.label} value={s.value} accent={s.accent} />
          </Link>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-bold">{t('adminApp.dashboard.today')}</h2>
          {completionRate !== null && <span className="text-sm text-slate-500">{t('adminApp.dashboard.completionRate', { rate: completionRate })}</span>}
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {todayCards.map((s) => (
            <Link key={s.label} to={withDate(s.link)} className="transition hover:opacity-90">
              <Stat label={s.label} value={s.value} accent={s.accent} />
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <h2 className="mb-4 text-lg font-bold">{t('adminApp.dashboard.last7')}</h2>
          <WeekChart days={data.last7Days} />
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">{t('adminApp.dashboard.driversByStatus')}</h2>
            {data.drivers.PENDING_REVIEW > 0 && (
              <Link to="/drivers?status=PENDING_REVIEW" className="text-sm font-semibold text-brand hover:underline">
                {t('adminApp.dashboard.openQueue')} →
              </Link>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {Object.values(DriverVerificationStatus).map((status) => (
              <Link key={status} to={`/drivers?status=${status}`} className="flex items-center justify-between py-3 hover:bg-slate-50">
                <Badge color={STATUS_COLORS[status]}>{t(`driver.status.${status}`)}</Badge>
                <span className="text-lg font-bold">{data.drivers[status]}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Stacked bars per day (completed / cancelled / no auto) with plain divs — no chart library. */
function WeekChart({ days }: { days: AdminDayStats[] }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...days.map((d) => d.completed + d.cancelled + d.unmatched));
  const parts = [
    { key: 'completed', color: 'bg-brand', label: t('adminApp.dashboard.completed') },
    { key: 'cancelled', color: 'bg-red-400', label: t('adminApp.dashboard.cancelled') },
    { key: 'unmatched', color: 'bg-slate-300', label: t('adminApp.dashboard.unmatched') },
  ] as const;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-48 items-end gap-2 sm:gap-4">
        {days.map((d) => {
          const total = d.completed + d.cancelled + d.unmatched;
          return (
            <Link
              key={d.date}
              to={`/rides?from=${d.date}&to=${d.date}`}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              title={`${d.date}: ${parts.map((p) => `${p.label} ${d[p.key]}`).join(', ')} · ${rupees(d.fares)}`}
            >
              <span className="text-xs font-bold text-slate-600">{total || ''}</span>
              <div className="flex w-full max-w-12 flex-col-reverse overflow-hidden rounded-md" style={{ height: `${(total / max) * 100}%` }}>
                {parts.map((p) => (d[p.key] > 0 ? <div key={p.key} className={p.color} style={{ flexGrow: d[p.key] }} /> : null))}
              </div>
            </Link>
          );
        })}
      </div>
      <div className="flex gap-2 sm:gap-4">
        {days.map((d) => (
          <div key={d.date} className="flex-1 text-center text-xs text-slate-500">
            <div>{shortDay(d.date)}</div>
            <div className="font-semibold text-slate-700">{d.fares > 0 ? rupees(d.fares) : ''}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
        {parts.map((p) => (
          <span key={p.key} className="flex items-center gap-1">
            <span className={`inline-block h-3 w-3 rounded-sm ${p.color}`} /> {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}
