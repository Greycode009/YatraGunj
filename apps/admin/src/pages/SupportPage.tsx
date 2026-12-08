/**
 * Support desk: "Report a problem" tickets from passengers and riders.
 * Open tickets come first (oldest at the top). Reply = push notification to the
 * person's phone; "Send, keep open" for "we're looking into it"; or close without a reply.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { AdminComplaint, ComplaintStatus } from '@autoride/types';
import { Badge, Button, Card, ConfirmDialog, ErrorBox, FilterTabs, PageLoading, RIDE_STATUS_COLORS } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime, rupees } from '@/lib/format';

const TABS: ComplaintStatus[] = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'];
const TAB_LABEL: Record<ComplaintStatus, string> = { OPEN: 'open', IN_REVIEW: 'inReview', RESOLVED: 'resolved', DISMISSED: 'dismissed' };
const STATUS_COLOR: Record<ComplaintStatus, 'green' | 'yellow' | 'red' | 'gray' | 'blue'> = { OPEN: 'yellow', IN_REVIEW: 'blue', RESOLVED: 'green', DISMISSED: 'gray' };

export function SupportPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((x) => x === params.get('status')) ?? 'OPEN';
  const [replying, setReplying] = useState<AdminComplaint | null>(null);
  const [dismissing, setDismissing] = useState<AdminComplaint | null>(null);

  const tickets = useQuery({ queryKey: ['admin', 'complaints', tab], queryFn: () => api.admin.complaints(tab), refetchInterval: 15_000 });

  const action = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'complaints'] });
      setReplying(null);
      setDismissing(null);
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-tight">{t('adminApp.support.title')}</h1>
        <FilterTabs<ComplaintStatus>
          value={tab}
          onChange={(v) => setParams(v ? { status: v } : {})}
          options={TABS.map((x) => ({ value: x, label: t(`adminApp.support.${TAB_LABEL[x]}`) }))}
        />
      </div>

      {action.error && <ErrorBox>{errorMessage(t, action.error)}</ErrorBox>}
      {tickets.isLoading ? (
        <PageLoading />
      ) : !tickets.data ? (
        <ErrorBox>{errorMessage(t, tickets.error)}</ErrorBox>
      ) : tickets.data.length === 0 ? (
        <Card className="text-center text-slate-500">{t('adminApp.support.none')}</Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {tickets.data.map((c) => (
            <TicketCard
              key={c.id}
              ticket={c}
              busy={action.isPending}
              onReply={() => setReplying(c)}
              onDismiss={() => setDismissing(c)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={dismissing !== null}
        title={t('adminApp.support.dismissConfirm')}
        message={t('adminApp.support.dismissHint')}
        confirmLabel={t('adminApp.support.dismiss')}
        cancelLabel={t('adminApp.driver.cancel')}
        tone="danger"
        loading={action.isPending}
        onConfirm={() => dismissing && action.mutate(() => api.admin.dismissComplaint(dismissing.id))}
        onClose={() => setDismissing(null)}
      />

      {replying && (
        <ReplyDialog
          ticket={replying}
          loading={action.isPending}
          onSend={(message, status) => action.mutate(() => api.admin.replyComplaint(replying.id, { message, status }))}
          onClose={() => setReplying(null)}
        />
      )}
    </div>
  );
}

function TicketCard({ ticket, busy, onReply, onDismiss }: { ticket: AdminComplaint; busy: boolean; onReply: () => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  const open = ticket.status === 'OPEN' || ticket.status === 'IN_REVIEW';
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge color={STATUS_COLOR[ticket.status]}>{t(`adminApp.support.${TAB_LABEL[ticket.status]}`)}</Badge>
          <span className="text-sm text-slate-500">{ticket.reporterRole === 'DRIVER' ? t('adminApp.support.byRider') : t('adminApp.support.byPassenger')}</span>
        </div>
        <span className="text-sm text-slate-500">{formatDateTime(ticket.createdAt)}</span>
      </div>

      <div>
        <div className="text-base font-medium">{t(`support.categories.${ticket.category}`)}</div>
        <p className="mt-1 whitespace-pre-wrap text-slate-700">{ticket.description}</p>
      </div>

      <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        <Person label={ticket.reporterRole === 'DRIVER' ? t('adminApp.support.byRider') : t('adminApp.support.byPassenger')} person={ticket.reporter} />
        {ticket.against && <Person label={t('adminApp.support.about')} person={ticket.against} />}
      </div>

      {ticket.ride && (
        <Link to={`/rides/${ticket.ride.id}`} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm hover:bg-slate-100">
          <span className="font-medium">{t('adminApp.support.ride')}:</span>
          <Badge color={RIDE_STATUS_COLORS[ticket.ride.status]}>{t(`adminApp.rideStatus.${ticket.ride.status}`)}</Badge>
          <span className="text-slate-700">
            {ticket.ride.pickupLandmark ?? '—'} – {ticket.ride.dropLandmark ?? '—'}
          </span>
          {ticket.ride.fare !== null && <span className="ml-auto font-medium">{rupees(ticket.ride.fare)}</span>}
        </Link>
      )}

      {ticket.reply && (
        <div className="rounded-lg border-l-2 border-brand bg-slate-50 p-3 text-sm">
          <div className="flex justify-between gap-2 text-xs text-slate-500">
            <span>{ticket.handledBy ? t('adminApp.support.repliedBy', { name: ticket.handledBy.name ?? ticket.handledBy.phone }) : t('adminApp.support.yourReply')}</span>
            {ticket.repliedAt && <span>{formatDateTime(ticket.repliedAt)}</span>}
          </div>
          <p className="mt-1 whitespace-pre-wrap">{ticket.reply}</p>
        </div>
      )}

      {open && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={onDismiss}>
            {t('adminApp.support.dismiss')}
          </Button>
          <Button disabled={busy} onClick={onReply}>
            {t('adminApp.support.reply')}
          </Button>
        </div>
      )}
    </Card>
  );
}

function Person({ label, person }: { label: string; person: { userId: string; name: string | null; phone: string } }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <Link to={`/people/${person.userId}`} className="font-medium text-brand hover:underline">
        {person.name ?? '—'}
      </Link>
      <a href={`tel:${person.phone}`} className="ml-2 text-slate-600 hover:underline">
        {person.phone}
      </a>
    </div>
  );
}

function ReplyDialog(props: { ticket: AdminComplaint; loading: boolean; onSend: (message: string, status: 'RESOLVED' | 'IN_REVIEW') => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const ready = text.trim().length >= 3;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={props.onClose}>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_32px_rgba(25,27,25,0.12)]" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-base font-medium">{t('adminApp.support.replyTitle', { name: props.ticket.reporter.name ?? props.ticket.reporter.phone })}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('adminApp.support.replyHint')}</p>
        <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{props.ticket.description}</p>
        <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={4} className="mt-4 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-brand" />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={props.onClose}>
            {t('adminApp.driver.cancel')}
          </Button>
          <Button variant="secondary" loading={props.loading} disabled={!ready} onClick={() => props.onSend(text.trim(), 'IN_REVIEW')}>
            {t('adminApp.support.sendKeepOpen')}
          </Button>
          <Button loading={props.loading} disabled={!ready} onClick={() => props.onSend(text.trim(), 'RESOLVED')}>
            {t('adminApp.support.send')}
          </Button>
        </div>
      </div>
    </div>
  );
}
