/**
 * One person: account (block / unblock), passenger + rider stats, late
 * cancellations and any break, recent rides, ratings they received.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { AdminUserDetail } from '@autoride/types';
import { RideTable } from '@/components/RideTable';
import { WalletCard } from '@/components/WalletCard';
import { Badge, Button, Card, ErrorBox, PageLoading, ReasonDialog, Stars, STATUS_COLORS } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime } from '@/lib/format';

export function PersonPage() {
  const { t } = useTranslation();
  const { userId = '' } = useParams();
  const queryClient = useQueryClient();
  const [blockOpen, setBlockOpen] = useState(false);

  const person = useQuery({ queryKey: ['admin', 'user', userId], queryFn: () => api.admin.getUser(userId) });

  const action = useMutation({
    mutationFn: (run: () => Promise<AdminUserDetail>) => run(),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'user', userId], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setBlockOpen(false);
    },
  });

  if (person.isLoading) return <PageLoading />;
  if (!person.data) return <ErrorBox>{errorMessage(t, person.error)}</ErrorBox>;
  const p = person.data;
  const blocked = p.status === 'BLOCKED';
  const isAdmin = p.roles.includes('ADMIN');

  const cancelBox = (label: string, c: AdminUserDetail['cancels']['asPassenger']) => (
    <div>
      <div className="text-xs font-semibold uppercase text-slate-500">{label}</div>
      <div className="text-2xl font-extrabold">{c.last24h}</div>
      <div className={`text-xs ${c.breakUntil ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
        {c.breakUntil ? t('adminApp.person.onBreakUntil', { time: formatDateTime(c.breakUntil) }) : t('adminApp.person.noBreak')}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <Link to="/people" className="text-sm font-semibold text-brand hover:underline">
        {t('adminApp.person.back')}
      </Link>

      {/* Header + account actions */}
      <Card className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{p.name ?? '—'}</h1>
            {p.roles.map((r) => (
              <Badge key={r} color={r === 'ADMIN' ? 'blue' : 'gray'}>
                {t(`adminApp.people.role${r}`)}
              </Badge>
            ))}
            <Badge color={blocked ? 'red' : 'green'}>{blocked ? t('adminApp.people.blocked') : t('adminApp.person.active')}</Badge>
          </div>
          <div className="text-slate-600">{p.phone}</div>
          <div className="text-sm text-slate-500">
            {t('adminApp.people.joined')}: {formatDateTime(p.createdAt)} · {t('adminApp.person.language')}: {p.language === 'ne' ? 'नेपाली' : 'English'}
          </div>
          {blocked && p.blockedReason && <div className="text-sm font-semibold text-red-600">{t('adminApp.person.blockedBecause', { reason: p.blockedReason })}</div>}
        </div>
        <div className="flex flex-wrap gap-2">
          {p.rider && (
            <Link to={`/drivers/${p.userId}`}>
              <Button variant="secondary">{t('adminApp.person.riderProfile')}</Button>
            </Link>
          )}
          {!isAdmin &&
            (blocked ? (
              <Button loading={action.isPending} onClick={() => action.mutate(() => api.admin.unblockUser(userId))}>
                {t('adminApp.person.unblock')}
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setBlockOpen(true)}>
                {t('adminApp.person.block')}
              </Button>
            ))}
        </div>
      </Card>
      {action.error && <ErrorBox>{errorMessage(t, action.error)}</ErrorBox>}

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <div className="mb-2 font-bold">{t('adminApp.people.passengerStats')}</div>
          {p.passenger ? (
            <div className="flex flex-col gap-1 text-sm">
              <Stars value={p.passenger.ratingAvg} />
              <div>
                ★ {p.passenger.ratingAvg.toFixed(1)} · {t('adminApp.insights.ratingCount', { count: p.passenger.ratingCount })}
              </div>
              <div>{t('adminApp.people.rideCount', { count: p.passenger.totalRides })}</div>
            </div>
          ) : (
            <div className="text-slate-400">—</div>
          )}
        </Card>
        <Card>
          <div className="mb-2 font-bold">{t('adminApp.people.riderStats')}</div>
          {p.rider ? (
            <div className="flex flex-col gap-1 text-sm">
              <div>
                <Badge color={STATUS_COLORS[p.rider.verificationStatus]}>{t(`driver.status.${p.rider.verificationStatus}`)}</Badge>
              </div>
              <Stars value={p.rider.ratingAvg} />
              <div>
                ★ {p.rider.ratingAvg.toFixed(1)} · {t('adminApp.insights.ratingCount', { count: p.rider.ratingCount })}
              </div>
              <div>{t('adminApp.people.rideCount', { count: p.rider.totalRides })}</div>
            </div>
          ) : (
            <div className="text-slate-400">—</div>
          )}
        </Card>
        <Card>
          <div className="mb-2 font-bold">{t('adminApp.person.cancels')}</div>
          <div className="grid grid-cols-2 gap-3">
            {cancelBox(t('adminApp.people.roleRIDER'), p.cancels.asPassenger)}
            {cancelBox(t('adminApp.people.roleDRIVER'), p.cancels.asRider)}
          </div>
        </Card>
      </div>

      {p.wallet && <WalletCard userId={p.userId} wallet={p.wallet} />}

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{t('adminApp.person.recentRides')}</h2>
        <RideTable rides={p.recentRides} emptyText={t('adminApp.rides.empty')} />
      </div>

      <Card>
        <h2 className="mb-3 text-lg font-bold">{t('adminApp.person.ratingsReceived')}</h2>
        {p.ratingsReceived.length === 0 ? (
          <p className="text-sm text-slate-500">{t('adminApp.ride.noRatings')}</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {p.ratingsReceived.map((r) => (
              <li key={`${r.rideId}-${r.rater.userId}`} className="flex flex-wrap items-start justify-between gap-2 py-2">
                <div>
                  <Stars value={r.score} />{' '}
                  <Link to={`/people/${r.rater.userId}`} className="text-slate-600 hover:underline">
                    {t('adminApp.person.from', { name: r.rater.name ?? r.rater.phone })}
                  </Link>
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
                </div>
                <Link to={`/rides/${r.rideId}`} className="text-xs text-slate-500 hover:underline">
                  {formatDateTime(r.createdAt)} →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ReasonDialog
        open={blockOpen}
        title={t('adminApp.person.blockTitle')}
        hint={t('adminApp.person.blockHint')}
        confirmLabel={t('adminApp.person.block')}
        cancelLabel={t('adminApp.driver.cancel')}
        loading={action.isPending}
        onConfirm={(reason) => action.mutate(() => api.admin.blockUser(userId, reason))}
        onClose={() => setBlockOpen(false)}
      />
    </div>
  );
}
