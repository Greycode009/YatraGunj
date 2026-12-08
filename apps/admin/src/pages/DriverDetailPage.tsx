/**
 * One driver: details, vehicle, document photos (approve/reject each), and
 * driver-level actions (approve / reject / suspend / reinstate).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { type DocumentType, type DriverDocumentView, type DriverMeView, REQUIRED_DRIVER_DOCUMENTS } from '@autoride/types';
import { Icon } from '@/components/icons';
import { Badge, Button, Card, ErrorBox, PageLoading, ReasonDialog, STATUS_COLORS } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime } from '@/lib/format';

const ALL_DOCUMENTS: DocumentType[] = [...REQUIRED_DRIVER_DOCUMENTS, 'DRIVER_PHOTO'];

/** Which reason dialog is open (null = none). */
type Dialog = { kind: 'rejectDoc'; type: DocumentType } | { kind: 'rejectDriver' } | { kind: 'suspend' } | null;

export function DriverDetailPage() {
  const { t } = useTranslation();
  const { userId = '' } = useParams();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const driver = useQuery({
    queryKey: ['admin', 'driver', userId],
    queryFn: () => api.admin.getDriver(userId),
    refetchInterval: 4 * 60_000, // document links expire after 5 minutes
  });

  /** Every action returns the updated driver -> show it, and refresh lists/counters. */
  const action = useMutation({
    mutationFn: (run: () => Promise<DriverMeView>) => run(),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'driver', userId], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'drivers'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      setDialog(null);
      setActionError(null);
    },
    onError: (err) => setActionError(errorMessage(t, err)),
  });

  if (driver.isLoading) return <PageLoading />;
  if (!driver.data) return <ErrorBox>{errorMessage(t, driver.error)}</ErrorBox>;
  const d = driver.data;

  const inReview = d.verificationStatus === 'PENDING_REVIEW';
  const docsByType = new Map(d.documents.map((doc) => [doc.type, doc]));
  const allRequiredApproved = REQUIRED_DRIVER_DOCUMENTS.every((type) => docsByType.get(type)?.status === 'APPROVED');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/drivers" className="text-sm font-medium text-brand hover:underline">
          {t('adminApp.driver.back')}
        </Link>
        <Link to={`/people/${userId}`} className="inline-flex items-center gap-0.5 text-sm font-medium text-brand hover:underline">
          {t('adminApp.person.recentRides')} · {t('adminApp.person.ratingsReceived')}
          <Icon name="chevronRight" size={14} className="inline" />
        </Link>
      </div>

      {/* Header: name, status, driver-level actions */}
      <Card className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">{d.name ?? '—'}</h1>
          <div className="mt-1 text-slate-600">{d.phone}</div>
          <div className="mt-2">
            <Badge color={STATUS_COLORS[d.verificationStatus]}>{t(`driver.status.${d.verificationStatus}`)}</Badge>
          </div>
          {d.rejectionReason && d.verificationStatus === 'REJECTED' && (
            <div className="mt-2 text-sm text-red-700">{d.rejectionReason}</div>
          )}
          {d.suspendedReason && <div className="mt-2 text-sm text-red-700">{d.suspendedReason}</div>}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap gap-2">
            {inReview && (
              <>
                <Button
                  disabled={!allRequiredApproved}
                  loading={action.isPending}
                  onClick={() => action.mutate(() => api.admin.approveDriver(userId))}
                >
                  <Icon name="check" size={16} />
                  {t('adminApp.driver.approveDriver')}
                </Button>
                <Button variant="danger" onClick={() => setDialog({ kind: 'rejectDriver' })}>
                  {t('adminApp.driver.rejectDriver')}
                </Button>
              </>
            )}
            {d.verificationStatus === 'APPROVED' && (
              <Button variant="danger" onClick={() => setDialog({ kind: 'suspend' })}>
                {t('adminApp.driver.suspend')}
              </Button>
            )}
            {d.verificationStatus === 'SUSPENDED' && (
              <Button loading={action.isPending} onClick={() => action.mutate(() => api.admin.reinstateDriver(userId))}>
                {t('adminApp.driver.reinstate')}
              </Button>
            )}
          </div>
          {inReview && !allRequiredApproved && <div className="text-xs text-slate-500">{t('adminApp.driver.approveHint')}</div>}
        </div>
      </Card>

      {actionError && <ErrorBox>{actionError}</ErrorBox>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-medium">{t('adminApp.driver.details')}</h2>
          <Field label={t('adminApp.driver.licenseNumber')} value={d.licenseNumber} />
          <Field label={t('adminApp.driver.citizenshipNumber')} value={d.citizenshipNumber} />
          <Field label={t('adminApp.driver.submittedAt')} value={formatDateTime(d.submittedAt)} />
          <Field label={t('adminApp.driver.approvedAt')} value={formatDateTime(d.approvedAt)} />
        </Card>
        <Card>
          <h2 className="mb-3 text-base font-medium">{t('adminApp.driver.vehicle')}</h2>
          {d.vehicle ? (
            <>
              <div className="mb-3 inline-block rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono text-sm font-medium tracking-wide">{d.vehicle.plateNumber}</div>
              <Field label={t('adminApp.driver.type')} value={d.vehicle.type === 'E_RICKSHAW' ? 'E-rickshaw' : 'Auto-rickshaw'} />
              <Field label={t('adminApp.driver.seats')} value={String(d.vehicle.seats)} />
              <Field label={t('adminApp.driver.color')} value={d.vehicle.color} />
            </>
          ) : (
            <div className="text-slate-500">{t('adminApp.driver.noVehicle')}</div>
          )}
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-base font-medium">{t('adminApp.driver.documents')}</h2>
        {!inReview && <div className="mb-3 text-sm text-slate-500">{t('adminApp.driver.reviewOnlyWhenPending')}</div>}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ALL_DOCUMENTS.map((type) => (
            <DocumentCard
              key={type}
              type={type}
              doc={docsByType.get(type)}
              required={type !== 'DRIVER_PHOTO'}
              canReview={inReview}
              busy={action.isPending}
              onApprove={() => action.mutate(() => api.admin.reviewDocument(userId, type, { decision: 'APPROVED' }))}
              onReject={() => setDialog({ kind: 'rejectDoc', type })}
            />
          ))}
        </div>
      </div>

      <ReasonDialog
        key={dialog ? JSON.stringify(dialog) : 'closed'}
        open={dialog !== null}
        title={
          dialog?.kind === 'rejectDoc'
            ? t('adminApp.driver.rejectDocTitle')
            : dialog?.kind === 'suspend'
              ? t('adminApp.driver.suspend')
              : t('adminApp.driver.rejectDriver')
        }
        hint={dialog?.kind === 'rejectDoc' ? t('adminApp.driver.rejectDocHint') : t('adminApp.driver.reasonHint')}
        confirmLabel={t('adminApp.driver.confirm')}
        cancelLabel={t('adminApp.driver.cancel')}
        loading={action.isPending}
        onClose={() => setDialog(null)}
        onConfirm={(text) => {
          if (!dialog) return;
          if (dialog.kind === 'rejectDoc') {
            action.mutate(() => api.admin.reviewDocument(userId, dialog.type, { decision: 'REJECTED', note: text }));
          } else if (dialog.kind === 'rejectDriver') {
            action.mutate(() => api.admin.rejectDriver(userId, text));
          } else {
            action.mutate(() => api.admin.suspendDriver(userId, text));
          }
        }}
      />
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex justify-between border-b border-slate-100 py-2 text-sm last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium">{value ?? '—'}</span>
    </div>
  );
}

function DocumentCard(props: {
  type: DocumentType;
  doc: DriverDocumentView | undefined;
  required: boolean;
  canReview: boolean;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const { t } = useTranslation();
  const { doc } = props;
  const [broken, setBroken] = useState(false);
  const statusColor = !doc ? 'gray' : doc.status === 'APPROVED' ? 'green' : doc.status === 'REJECTED' ? 'red' : 'yellow';

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-medium">{t(`driver.documents.${props.type}`)}</div>
          <div className="text-xs text-slate-500">{props.required ? t('adminApp.driver.required') : t('adminApp.driver.optional')}</div>
        </div>
        <Badge color={statusColor}>{doc ? t(`driverApp.docStatus.${doc.status}`) : t('adminApp.driver.notUploaded')}</Badge>
      </div>

      <div className="flex h-48 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
        {doc?.viewUrl && !broken ? (
          doc.mimeType === 'application/pdf' ? (
            <a href={doc.viewUrl} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-2 text-sm font-medium text-brand hover:underline"><Icon name="file" size={28} />PDF</a>
          ) : (
            <a href={doc.viewUrl} target="_blank" rel="noreferrer" title={t('adminApp.driver.openFull')} className="h-full w-full">
              <img src={doc.viewUrl} alt={props.type} onError={() => setBroken(true)} className="h-full w-full object-contain" />
            </a>
          )
        ) : (
          <span className="text-slate-400">{doc ? <Icon name="image" size={28} /> : '—'}</span>
        )}
      </div>

      {doc?.status === 'REJECTED' && doc.reviewNote && <div className="text-sm text-red-700">{doc.reviewNote}</div>}

      {props.canReview && doc && (
        <div className="flex gap-2">
          <Button className="flex-1" disabled={doc.status === 'APPROVED' || props.busy} onClick={props.onApprove}>
            <Icon name="check" size={16} />
            {t('adminApp.driver.approve')}
          </Button>
          <Button className="flex-1" variant="secondary" disabled={doc.status === 'REJECTED' || props.busy} onClick={props.onReject}>
            <Icon name="close" size={16} />
            {t('adminApp.driver.reject')}
          </Button>
        </div>
      )}
    </Card>
  );
}
