/**
 * SOS desk. Refreshes every 5 seconds. For each alert: who pressed it, their
 * phone (tap to call), where they were, the ride and both people, and the
 * rider's live location. "I'm handling it" -> then "Resolve" with a note.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { AdminSosAlert } from '@autoride/types';
import { Icon } from '@/components/icons';
import { Badge, Button, Card, ErrorBox, FilterTabs, PageLoading, ReasonDialog, RIDE_STATUS_COLORS } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime } from '@/lib/format';

const TABS = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { OPEN: 'open', ACKNOWLEDGED: 'acknowledged', RESOLVED: 'resolved' };
const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

export function SosPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((x) => x === params.get('status')) ?? null;
  const [resolving, setResolving] = useState<string | null>(null);

  const alerts = useQuery({ queryKey: ['admin', 'sos', tab ?? 'all'], queryFn: () => api.admin.sosAlerts(tab ?? undefined), refetchInterval: 5000 });

  const action = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'sos'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      setResolving(null);
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-tight">{t('adminApp.sos.title')}</h1>
        <FilterTabs<Tab>
          value={tab}
          onChange={(v) => setParams(v ? { status: v } : {})}
          options={[...TABS.map((x) => ({ value: x, label: t(`adminApp.sos.${TAB_LABEL[x]}`) })), { value: null, label: t('adminApp.sos.all') }]}
        />
      </div>

      {action.error && <ErrorBox>{errorMessage(t, action.error)}</ErrorBox>}
      {alerts.isLoading ? (
        <PageLoading />
      ) : !alerts.data ? (
        <ErrorBox>{errorMessage(t, alerts.error)}</ErrorBox>
      ) : alerts.data.length === 0 ? (
        <Card className="text-center text-slate-500">{t('adminApp.sos.none')}</Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {alerts.data.map((a) => (
            <SosCard
              key={a.id}
              alert={a}
              busy={action.isPending}
              onAcknowledge={() => action.mutate(() => api.admin.acknowledgeSos(a.id))}
              onResolve={() => setResolving(a.id)}
            />
          ))}
        </div>
      )}

      <ReasonDialog
        open={resolving !== null}
        title={t('adminApp.sos.resolveTitle')}
        hint={t('adminApp.sos.resolveHint')}
        confirmLabel={t('adminApp.sos.resolve')}
        cancelLabel={t('adminApp.driver.cancel')}
        loading={action.isPending}
        onConfirm={(note) => resolving && action.mutate(() => api.admin.resolveSos(resolving, note))}
        onClose={() => setResolving(null)}
      />
    </div>
  );
}

function SosCard({ alert: a, busy, onAcknowledge, onResolve }: { alert: AdminSosAlert; busy: boolean; onAcknowledge: () => void; onResolve: () => void }) {
  const { t } = useTranslation();
  const tone = a.status === 'OPEN' ? 'border-red-300 shadow-[inset_3px_0_0_var(--color-red-700)]' : a.status === 'ACKNOWLEDGED' ? 'shadow-[inset_3px_0_0_var(--color-amber-500)]' : '';

  return (
    <Card className={`flex flex-col gap-3 ${tone}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge color={a.status === 'OPEN' ? 'red' : a.status === 'ACKNOWLEDGED' ? 'yellow' : 'green'}>{t(`adminApp.sos.${TAB_LABEL[a.status]}`)}</Badge>
          <span className="text-sm font-medium">
            {a.raisedAs === 'DRIVER' ? t('adminApp.sos.raisedByRider') : t('adminApp.sos.raisedByPassenger')}
          </span>
        </div>
        <span className="text-sm text-slate-500">{formatDateTime(a.createdAt)}</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to={`/people/${a.person.userId}`} className="text-base font-medium hover:underline">
            {a.person.name ?? '—'}
          </Link>
          <div className="text-slate-600">{a.person.phone}</div>
        </div>
        <a href={`tel:${a.person.phone}`} className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800">
          <Icon name="phone" size={16} />
          {t('adminApp.sos.call', { phone: a.person.phone })}
        </a>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {a.lat !== null && a.lng !== null && (
          <a href={mapsLink(a.lat, a.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline">
            <Icon name="pin" size={16} />
            {t('adminApp.sos.phoneGps')} · {t('adminApp.sos.openMap')}
          </a>
        )}
        {a.ride?.riderLocation && (
          <a href={mapsLink(a.ride.riderLocation.lat, a.ride.riderLocation.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline">
            <Icon name="rider" size={16} />
            {t('adminApp.sos.riderLive')} · {t('adminApp.sos.openMap')}
          </a>
        )}
        <span className="inline-flex items-center gap-1 text-slate-600">
          {a.contactNotified && <Icon name="check" size={16} className="text-brand" />}
          {a.contactNotified ? t('adminApp.sos.contactNotified') : t('adminApp.sos.noContact')}
        </span>
      </div>

      {a.ride ? (
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <div className="mb-1 flex items-center justify-between gap-2">
            <Link to={`/rides/${a.ride.id}`} className="font-medium hover:underline">
              {t('adminApp.sos.ride')}: {a.ride.pickupLandmark ?? t('adminApp.ride.pickup')} – {a.ride.dropLandmark ?? t('adminApp.ride.drop')}
            </Link>
            <Badge color={RIDE_STATUS_COLORS[a.ride.status]}>{t(`adminApp.rideStatus.${a.ride.status}`)}</Badge>
          </div>
          <div>
            {t('adminApp.rides.passenger')}: {a.ride.passenger.name ?? '—'} · <a href={`tel:${a.ride.passenger.phone}`} className="underline">{a.ride.passenger.phone}</a>
          </div>
          {a.ride.rider && (
            <div>
              {t('adminApp.rides.rider')}: {a.ride.rider.name ?? '—'} · <a href={`tel:${a.ride.rider.phone}`} className="underline">{a.ride.rider.phone}</a>
              {a.ride.rider.plateNumber && <span className="ml-1 font-mono">({a.ride.rider.plateNumber})</span>}
            </div>
          )}
        </div>
      ) : (
        <div className="text-sm text-slate-500">{t('adminApp.sos.noRide')}</div>
      )}

      {a.note && <p className="flex gap-2 text-sm text-slate-700"><Icon name="note" size={16} className="mt-0.5 text-slate-500" />{a.note}</p>}
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        {a.acknowledgedAt && <span>{t('adminApp.sos.handledAt', { time: formatDateTime(a.acknowledgedAt) })}</span>}
        {a.resolvedAt && <span>· {t('adminApp.sos.resolvedAt', { time: formatDateTime(a.resolvedAt) })}</span>}
      </div>

      {a.status !== 'RESOLVED' && (
        <div className="flex gap-2">
          {a.status === 'OPEN' && (
            <Button variant="danger" loading={busy} onClick={onAcknowledge}>
              {t('adminApp.sos.acknowledge')}
            </Button>
          )}
          <Button variant="secondary" onClick={onResolve}>
            {t('adminApp.sos.resolve')}
          </Button>
        </div>
      )}
    </Card>
  );
}
