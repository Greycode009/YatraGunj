/**
 * One ride, everything about it: map, people, money, the status timeline
 * (who did what, when), every offer, ratings — and "End this ride" for stuck rides.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as maplibregl from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { ACTIVE_RIDE_STATUSES, type LatLng } from '@autoride/types';
import { cancelReasonLabel } from '@/components/RideTable';
import { RouteMark } from '@/components/icons';
import { Badge, Button, Card, ErrorBox, PageLoading, ReasonDialog, RIDE_STATUS_COLORS, Stars } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime, km, rupees } from '@/lib/format';
import { OSM_STYLE } from '@/lib/map-style';

export function RideDetailPage() {
  const { t } = useTranslation();
  const { rideId = '' } = useParams();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const detail = useQuery({
    queryKey: ['admin', 'ride', rideId],
    queryFn: () => api.admin.getRide(rideId),
    // a live ride keeps changing; finished ones don't
    refetchInterval: (q) => (q.state.data && ACTIVE_RIDE_STATUSES.includes(q.state.data.ride.status) ? 5000 : false),
  });

  const cancel = useMutation({
    mutationFn: (reason: string) => api.admin.cancelRide(rideId, reason),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'ride', rideId], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rides'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      setConfirmOpen(false);
    },
  });

  if (detail.isLoading) return <PageLoading />;
  if (!detail.data) return <ErrorBox>{errorMessage(t, detail.error)}</ErrorBox>;
  const { ride, timeline, offers, ratings, cancelPenaltyFor } = detail.data;
  const live = ACTIVE_RIDE_STATUSES.includes(ride.status);
  const who = (role: string | null) =>
    role === 'RIDER' ? t('adminApp.rides.whoPassenger') : role === 'DRIVER' ? t('adminApp.rides.whoRider') : role === 'ADMIN' ? t('adminApp.ride.admin') : t('adminApp.ride.system');

  return (
    <div className="flex flex-col gap-5">
      <Link to="/rides" className="text-sm font-medium text-brand hover:underline">
        {t('adminApp.ride.back')}
      </Link>

      {/* Header */}
      <Card className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={RIDE_STATUS_COLORS[ride.status]}>{t(`adminApp.rideStatus.${ride.status}`)}</Badge>
            {ride.rideType === 'SHARED' && <span className="text-sm text-slate-500">{t('adminApp.rides.shared', { seats: ride.seats })}</span>}
            <span className="font-mono text-xs text-slate-400">{ride.id}</span>
          </div>
          <div className="flex gap-3">
            <RouteMark />
            <div className="flex flex-col gap-1 text-lg font-medium leading-snug">
              <span>{ride.pickup.landmark ?? t('adminApp.ride.pickup')}</span>
              <span>{ride.drop.landmark ?? t('adminApp.ride.drop')}</span>
            </div>
          </div>
          <div className="text-sm text-slate-500">
            {formatDateTime(ride.requestedAt)} · {km(ride.distanceMeters)}
          </div>
          {ride.cancelReason && (
            <div className="text-sm">
              <span className="font-medium">{t('adminApp.ride.cancelReason')}:</span> {cancelReasonLabel(t, ride.cancelReason)}
              {cancelPenaltyFor && (
                <span className="ml-2 text-red-700">
                  ({t('adminApp.rides.counts', { who: who(cancelPenaltyFor) })})
                </span>
              )}
            </div>
          )}
        </div>
        {live && (
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            {t('adminApp.ride.forceCancel')}
          </Button>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Map */}
        <div className="h-72 overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2 lg:h-auto lg:min-h-80">
          <RouteMap pickup={ride.pickup} drop={ride.drop} />
        </div>

        {/* People + money */}
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3">
            <PersonRow label={t('adminApp.rides.passenger')} userId={ride.rider?.userId ?? null} name={ride.rider?.name ?? null} phone={ride.rider?.phone ?? null} rating={ride.rider?.rating} />
            <PersonRow label={t('adminApp.rides.rider')} userId={ride.driver?.userId ?? null} name={ride.driver?.name ?? null} phone={ride.driver?.phone ?? null} rating={ride.driver?.rating} extra={ride.driver?.plateNumber ?? undefined} />
          </Card>
          <Card className="grid grid-cols-2 gap-3 text-sm">
            <Money label={t('adminApp.ride.offered')} value={rupees(ride.offeredFare)} />
            <Money label={t('adminApp.ride.agreed')} value={rupees(ride.agreedFare)} strong />
            <Money label={t('adminApp.ride.suggested')} value={rupees(ride.suggestedFare)} />
            <Money label={t('adminApp.ride.range')} value={`${rupees(ride.minFare)}–${rupees(ride.maxFare)}`} />
            {ride.tripOtp && <Money label={t('adminApp.ride.tripCode')} value={ride.tripOtp} />}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Timeline */}
        <Card>
          <h2 className="mb-3 text-base font-medium">{t('adminApp.ride.timeline')}</h2>
          <ol className="flex flex-col gap-3 border-l-2 border-slate-200 pl-4">
            {timeline.map((step, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white bg-brand" />
                <div className="font-medium">{t(`adminApp.rideStatus.${step.to}`)}</div>
                <div className="text-xs text-slate-500">
                  {formatDateTime(step.at)} · {t('adminApp.ride.by', { who: who(step.actorRole) })}
                </div>
                {step.reason && <div className="text-xs text-slate-600">{cancelReasonLabel(t, step.reason)}</div>}
              </li>
            ))}
          </ol>
        </Card>

        {/* Offers */}
        <Card>
          <h2 className="mb-3 text-base font-medium">{t('adminApp.ride.offers')}</h2>
          {offers.length === 0 ? (
            <p className="text-sm text-slate-500">{t('adminApp.ride.noOffers')}</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {offers.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <Link to={`/people/${o.rider.userId}`} className="font-medium hover:underline">
                      {o.rider.name ?? o.rider.phone}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {km(o.distanceMeters)} · {o.isCounterOffer ? t('adminApp.ride.counter') : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">{rupees(o.amount)}</div>
                    <Badge color={o.status === 'ACCEPTED' ? 'green' : o.status === 'PENDING' ? 'blue' : 'gray'}>{o.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Ratings */}
        <Card>
          <h2 className="mb-3 text-base font-medium">{t('adminApp.ride.ratings')}</h2>
          {ratings.length === 0 ? (
            <p className="text-sm text-slate-500">{t('adminApp.ride.noRatings')}</p>
          ) : (
            <ul className="flex flex-col gap-3 text-sm">
              {ratings.map((r, i) => (
                <li key={i}>
                  <div className="text-xs font-medium text-slate-500">
                    {r.raterRole === 'RIDER' ? t('adminApp.ride.passengerRated') : t('adminApp.ride.riderRated')}
                  </div>
                  <Stars value={r.score} />
                  {r.tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {r.tags.map((tag) => (
                        <Badge key={tag} color="gray">
                          {t(`rating.tags.${tag}`, { defaultValue: tag })}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {r.comment && <p className="mt-1 text-slate-700">“{r.comment}”</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {cancel.error && <ErrorBox>{errorMessage(t, cancel.error)}</ErrorBox>}
      <ReasonDialog
        open={confirmOpen}
        title={t('adminApp.ride.forceCancelTitle')}
        hint={t('adminApp.ride.forceCancelHint')}
        confirmLabel={t('adminApp.ride.forceCancel')}
        cancelLabel={t('adminApp.driver.cancel')}
        loading={cancel.isPending}
        onConfirm={(reason) => cancel.mutate(reason)}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
}

function PersonRow(props: { label: string; userId: string | null; name: string | null; phone: string | null; rating: number | undefined; extra?: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{props.label}</div>
      {props.userId ? (
        <div className="flex items-center justify-between gap-2">
          <div>
            <Link to={`/people/${props.userId}`} className="font-medium hover:underline">
              {props.name ?? '—'}
            </Link>
            <div className="text-sm text-slate-500">
              {props.phone} {props.extra ? <span className="font-mono">· {props.extra}</span> : null}
            </div>
          </div>
          {props.rating !== undefined && <Stars value={props.rating} />}
        </div>
      ) : (
        <div className="text-slate-400">—</div>
      )}
    </div>
  );
}

function Money({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={strong ? 'text-lg font-medium text-brand' : 'font-medium'}>{value}</div>
    </div>
  );
}

/** Pickup (green) and drop (red) on an OpenStreetMap map, framed to fit both. */
function RouteMap({ pickup, drop }: { pickup: LatLng; drop: LatLng }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = new maplibregl.Map({ container: ref.current, style: OSM_STYLE, center: [pickup.lng, pickup.lat], zoom: 14 });
    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    new maplibregl.Marker({ color: '#0f7b3f' }).setLngLat([pickup.lng, pickup.lat]).addTo(map);
    new maplibregl.Marker({ color: '#d32f2f' }).setLngLat([drop.lng, drop.lat]).addTo(map);
    map.fitBounds(
      new maplibregl.LngLatBounds([pickup.lng, pickup.lat], [pickup.lng, pickup.lat]).extend([drop.lng, drop.lat]),
      { padding: 60, maxZoom: 16, duration: 0 },
    );
    map.on('load', () => {
      // straight dashed line pickup -> drop (not the road route)
      map.addSource('route', {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[pickup.lng, pickup.lat], [drop.lng, drop.lat]] } },
      });
      map.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#0f7b3f', 'line-width': 3, 'line-dasharray': [2, 2] } });
    });
    return () => map.remove();
  }, [pickup.lat, pickup.lng, drop.lat, drop.lng]);

  return <div ref={ref} className="h-full min-h-72 w-full" />;
}

