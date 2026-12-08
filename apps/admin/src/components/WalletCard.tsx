/**
 * A rider's wallet on their person page: balance with AutoRide, history, and
 * forms to record money that changed hands outside the app.
 *   Rider paid cash  -> SETTLEMENT (+)    Pay out to rider -> PAYOUT (−)    Correction -> ADJUSTMENT (±)
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminWalletActionRequest, RiderWalletView } from '@autoride/types';
import { Badge, Button, Card, ErrorBox } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime, rupees } from '@/lib/format';

type Action = AdminWalletActionRequest['type'];

export function WalletCard({ userId, wallet }: { userId: string; wallet: RiderWalletView }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [action, setAction] = useState<Action | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [negative, setNegative] = useState(false);

  const save = useMutation({
    mutationFn: (input: AdminWalletActionRequest) => api.admin.walletEntry(userId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'user', userId] });
      setAction(null);
      setAmount('');
      setNote('');
      setNegative(false);
    },
  });

  const paisa = Math.round(Number(amount) * 100);
  const valid = Number.isFinite(paisa) && paisa >= 100 && note.trim().length >= 3;
  const owes = wallet.balance < 0;
  const labels: Record<Action, string> = {
    SETTLEMENT: t('adminApp.person.recordSettlement'),
    PAYOUT: t('adminApp.person.recordPayout'),
    ADJUSTMENT: t('adminApp.person.recordAdjustment'),
  };

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-medium">{t('adminApp.person.wallet')}</h2>
          <div className={`text-2xl font-medium ${owes ? 'text-red-700' : 'text-slate-900'}`}>
            {wallet.balance === 0
              ? t('wallet.settled')
              : owes
                ? t('adminApp.person.walletOwes', { amount: rupees(-wallet.balance) })
                : t('adminApp.person.walletOwed', { amount: rupees(wallet.balance) })}
          </div>
          {!wallet.canTakeRides && <Badge color="red">{t('adminApp.person.walletBlocked')}</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(labels) as Action[]).map((a) => (
            <Button key={a} variant={action === a ? 'primary' : 'secondary'} onClick={() => setAction(action === a ? null : a)}>
              {labels[a]}
            </Button>
          ))}
        </div>
      </div>

      {action && (
        <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-4">
          <div className="text-sm font-medium">{labels[action]}</div>
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-slate-600">{t('adminApp.person.amountRs')}</span>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-32 rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand" />
            </label>
            <label className="flex min-w-60 flex-1 flex-col gap-1 text-sm">
              <span className="font-medium text-slate-600">{t('adminApp.person.note')}</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand" />
            </label>
          </div>
          {action === 'ADJUSTMENT' && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} />
              {t('adminApp.person.takeAway')}
            </label>
          )}
          {save.error && <ErrorBox>{errorMessage(t, save.error)}</ErrorBox>}
          <Button
            className="self-start"
            disabled={!valid}
            loading={save.isPending}
            onClick={() => save.mutate({ type: action, amount: paisa, note: note.trim(), ...(action === 'ADJUSTMENT' ? { negative } : {}) })}
          >
            {t('adminApp.person.save')}
          </Button>
        </div>
      )}

      {wallet.entries.length === 0 ? (
        <p className="text-sm text-slate-500">{t('wallet.empty')}</p>
      ) : (
        <table className="w-full text-left text-sm">
          <tbody className="divide-y divide-slate-100">
            {wallet.entries.map((e) => (
              <tr key={e.id}>
                <td className="py-2 pr-3 text-slate-500">{formatDateTime(e.createdAt)}</td>
                <td className="py-2 pr-3 font-medium">
                  {t(`wallet.types.${e.type}`)}
                  {e.note && <div className="text-xs font-normal text-slate-500">{e.note}</div>}
                </td>
                <td className={`py-2 pr-3 text-right font-medium ${e.amount >= 0 ? 'text-slate-900' : 'text-red-700'}`}>
                  {e.amount >= 0 ? '+' : '−'}
                  {rupees(Math.abs(e.amount))}
                </td>
                <td className="py-2 text-right text-xs text-slate-500">= {rupees(e.balanceAfter)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
