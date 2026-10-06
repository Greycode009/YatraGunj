/** Table of rides (Rides page and a person's recent rides). Click a row to open the ride. */
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { AdminRideListItem } from '@autoride/types';
import { Badge, Card, RIDE_STATUS_COLORS } from '@/components/ui';
import { formatDateTime, km, rupees } from '@/lib/format';

export function RideTable({ rides, emptyText }: { rides: AdminRideListItem[]; emptyText: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">{t('adminApp.rides.when')}</th>
            <th className="px-4 py-3">{t('adminApp.rides.route')}</th>
            <th className="px-4 py-3">{t('adminApp.rides.passenger')}</th>
            <th className="px-4 py-3">{t('adminApp.rides.rider')}</th>
            <th className="px-4 py-3 text-right">{t('adminApp.rides.fare')}</th>
            <th className="px-4 py-3">{t('adminApp.rides.status')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rides.map((r) => (
            <tr key={r.id} onClick={() => navigate(`/rides/${r.id}`)} className="cursor-pointer align-top hover:bg-slate-50">
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(r.requestedAt)}</td>
              <td className="px-4 py-3">
                <div className="max-w-64 truncate font-semibold">{r.pickupLandmark ?? '📍'}</div>
                <div className="max-w-64 truncate text-slate-500">→ {r.dropLandmark ?? '🏁'} · {km(r.distanceMeters)}</div>
              </td>
              <td className="px-4 py-3">
                <div className="font-semibold">{r.passenger.name ?? '—'}</div>
                <div className="text-slate-500">{r.passenger.phone}</div>
              </td>
              <td className="px-4 py-3">
                {r.rider ? (
                  <>
                    <div className="font-semibold">{r.rider.name ?? '—'}</div>
                    <div className="text-slate-500">{r.rider.phone}</div>
                  </>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-bold">{rupees(r.fare)}</td>
              <td className="px-4 py-3">
                <Badge color={RIDE_STATUS_COLORS[r.status]}>{t(`adminApp.rideStatus.${r.status}`)}</Badge>
                {r.rideType === 'SHARED' && (
                  <div className="mt-1">
                    <Badge color="blue">{t('adminApp.rides.shared', { seats: r.seats })}</Badge>
                  </div>
                )}
                {r.cancelReason && <div className="mt-1 text-xs text-slate-500">{cancelReasonLabel(t, r.cancelReason)}</div>}
                {r.cancelPenaltyFor && (
                  <div className="mt-0.5 text-xs font-semibold text-red-600">
                    {t('adminApp.rides.counts', { who: t(r.cancelPenaltyFor === 'RIDER' ? 'adminApp.rides.whoPassenger' : 'adminApp.rides.whoRider') })}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rides.length === 0 && <div className="p-8 text-center text-slate-500">{emptyText}</div>}
    </Card>
  );
}

/** Reason codes -> words; admin reasons ("admin: …") are shown as written. */
export function cancelReasonLabel(t: (key: string, opts?: { defaultValue: string }) => string, reason: string): string {
  return reason.startsWith('admin:') ? reason : t(`cancel.reasons.${reason}`, { defaultValue: reason });
}
