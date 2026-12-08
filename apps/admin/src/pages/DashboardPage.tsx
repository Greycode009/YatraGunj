/**
 * Dashboard: what's happening now, today's numbers, a 7-day chart, and riders
 * by status. Every card links to the page with the details. Refreshes every 15 s.
 */
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { type AdminDayStats, DriverVerificationStatus } from '@autoride/types';
import { Icon } from '@/components/icons';
import { Badge, Card, ErrorBox, PageHeader, PageLoading, SectionTitle, Stat, StatGrid, STATUS_COLORS } from '@/components/ui';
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
    ...(data.openSos > 0 ? [{ label: t('adminApp.dashboard.openSos'), value: data.openSos, link: '/sos', tone: 'danger' as const }] : []),
    { label: t('adminApp.dashboard.activeRides'), value: data.activeRides, link: '/rides?group=active' },
    { label: t('adminApp.dashboard.onlineNow'), value: data.onlineNow, link: '/map' },
    { label: t('adminApp.dashboard.pendingReview'), value: data.drivers.PENDING_REVIEW, link: '/drivers?status=PENDING_REVIEW' },
    { label: t('adminApp.dashboard.riders'), value: data.ridersTotal.toLocaleString('en-IN'), link: '/people?tab=passengers' },
  ];
  const rideCards = [
    { label: t('adminApp.dashboard.requested'), value: today.requested, link: '/rides' },
    { label: t('adminApp.dashboard.completed'), value: today.completed, link: '/rides?group=completed' },
    { label: t('adminApp.dashboard.cancelled'), value: today.cancelled, link: '/rides?group=cancelled' },
    { label: t('adminApp.dashboard.unmatched'), value: today.unmatched, link: '/rides?group=unmatched' },
  ];
  const moneyCards = [
    { label: t('adminApp.dashboard.fares'), value: rupees(today.fares), link: '/rides?group=completed' },
    { label: t('adminApp.dashboard.commission'), value: rupees(today.commission), link: '/rides?group=completed' },
    { label: t('adminApp.dashboard.onlinePaid'), value: rupees(today.onlinePaid), link: '/rides?group=completed' },
  ];
  const withDate = (link: string) => `${link}${link.includes('?') ? '&' : '?'}from=${today.date}&to=${today.date}`;
  const todayLabel = new Date(`${today.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('adminApp.nav.dashboard')}>
        <span className="text-sm text-slate-500">{todayLabel}</span>
      </PageHeader>

      <StatGrid className={`grid-cols-2 ${now.length === 5 ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
        {now.map((s, i) => (
          <Link key={s.label} to={s.link} className={now.length === 5 && i === 0 ? 'col-span-2 xl:col-span-1' : ''}>
            <Stat bare label={s.label} value={s.value} tone={'tone' in s ? s.tone : undefined} />
          </Link>
        ))}
      </StatGrid>

      <section className="flex flex-col gap-3">
        <SectionTitle right={completionRate !== null && <span className="text-sm text-slate-500">{t('adminApp.dashboard.completionRate', { rate: completionRate })}</span>}>
          {t('adminApp.dashboard.today')}
        </SectionTitle>
        <StatGrid className="grid-cols-2 md:grid-cols-4">
          {rideCards.map((s) => (
            <Link key={s.label} to={withDate(s.link)}>
              <Stat bare label={s.label} value={s.value} />
            </Link>
          ))}
        </StatGrid>
        <StatGrid className="grid-cols-1 sm:grid-cols-3">
          {moneyCards.map((s) => (
            <Link key={s.label} to={withDate(s.link)}>
              <Stat bare label={s.label} value={s.value} />
            </Link>
          ))}
        </StatGrid>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="flex flex-col gap-5 xl:col-span-2">
          <SectionTitle>{t('adminApp.dashboard.last7')}</SectionTitle>
          <WeekChart days={data.last7Days} />
        </Card>

        <Card className="flex flex-col gap-3">
          <SectionTitle
            right={
              data.drivers.PENDING_REVIEW > 0 && (
                <Link to="/drivers?status=PENDING_REVIEW" className="inline-flex items-center text-sm font-medium text-brand hover:underline">
                  {t('adminApp.dashboard.openQueue')}
                  <Icon name="chevronRight" size={16} />
                </Link>
              )
            }
          >
            {t('adminApp.dashboard.driversByStatus')}
          </SectionTitle>
          <div className="-mx-2 flex flex-col">
            {Object.values(DriverVerificationStatus).map((status) => (
              <Link key={status} to={`/drivers?status=${status}`} className="flex h-11 items-center justify-between rounded-lg px-2 hover:bg-slate-50">
                <Badge color={STATUS_COLORS[status]}>{t(`driver.status.${status}`)}</Badge>
                <span className="text-base font-medium">{data.drivers[status]}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/**
 * Stacked bars per day: completed (green, the one that matters), cancelled and no auto (greys).
 * Plain divs, no chart library. Today's bar is full strength, earlier days a little lighter.
 */
function WeekChart({ days }: { days: AdminDayStats[] }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...days.map((d) => d.completed + d.cancelled + d.unmatched));
  const parts = [
    { key: 'completed', color: 'bg-brand', label: t('adminApp.dashboard.completed') },
    { key: 'cancelled', color: 'bg-slate-400', label: t('adminApp.dashboard.cancelled') },
    { key: 'unmatched', color: 'bg-slate-200', label: t('adminApp.dashboard.unmatched') },
  ] as const;
  const lastIndex = days.length - 1;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative flex h-52 items-end gap-2 sm:gap-4">
        {/* Muted guide lines at the top, middle and bottom. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          <div className="border-t border-dashed border-slate-200" />
          <div className="border-t border-dashed border-slate-200" />
          <div className="border-t border-slate-200" />
        </div>
        {max === 1 && days.every((d) => d.completed + d.cancelled + d.unmatched === 0) && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">{t('adminApp.dashboard.noRidesWeek')}</div>
        )}
        {days.map((d, i) => {
          const total = d.completed + d.cancelled + d.unmatched;
          return (
            <Link
              key={d.date}
              to={`/rides?from=${d.date}&to=${d.date}`}
              className={`relative flex h-full flex-1 flex-col items-center justify-end gap-1.5 ${i === lastIndex ? '' : 'opacity-80 hover:opacity-100'}`}
              title={`${d.date}: ${parts.map((p) => `${p.label} ${d[p.key]}`).join(', ')} · ${rupees(d.fares)}`}
            >
              <span className="text-xs text-slate-600">{total || ''}</span>
              <div className="flex w-full max-w-10 flex-col-reverse gap-px overflow-hidden rounded-t-md" style={{ height: `${(total / max) * 88}%` }}>
                {parts.map((p) => (d[p.key] > 0 ? <div key={p.key} className={p.color} style={{ flexGrow: d[p.key] }} /> : null))}
              </div>
            </Link>
          );
        })}
      </div>
      <div className="flex gap-2 sm:gap-4">
        {days.map((d, i) => (
          <div key={d.date} className="flex-1 text-center text-xs">
            <div className={i === lastIndex ? 'font-medium text-slate-900' : 'text-slate-500'}>{shortDay(d.date)}</div>
            <div className="mt-0.5 text-slate-500">{d.fares > 0 ? rupees(d.fares) : ''}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
        {parts.map((p) => (
          <span key={p.key} className="flex items-center gap-1.5">
            <span className={`inline-block h-2 w-2 rounded-sm ${p.color}`} /> {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}
