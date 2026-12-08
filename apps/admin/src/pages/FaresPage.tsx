/**
 * Fare rules. Admins type prices in RUPEES; we store paisa (×100).
 * The example price uses the same formula as the server (calculateFare from @autoride/types).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type AdminFareRule, calculateFare, type UpdateFareRuleRequest } from '@autoride/types';
import { Icon } from '@/components/icons';
import { Badge, Button, Card, ErrorBox, PageLoading } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatDateTime, rupees } from '@/lib/format';

/** The rules the apps use today (see PricingService.estimate): e-rickshaw private + shared (per seat). */
const IN_USE_VEHICLE = 'E_RICKSHAW';

export function FaresPage() {
  const { t } = useTranslation();
  const rules = useQuery({ queryKey: ['admin', 'fare-rules'], queryFn: api.admin.fareRules });

  if (rules.isLoading) return <PageLoading />;
  if (!rules.data) return <ErrorBox>{errorMessage(t, rules.error)}</ErrorBox>;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight">{t('adminApp.fares.title')}</h1>
      <p className="text-sm text-slate-600">{t('adminApp.fares.hint')}</p>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {rules.data.map((rule) => (
          <FareRuleCard key={rule.id} rule={rule} />
        ))}
      </div>
    </div>
  );
}

/** Editable copy of the money fields, in rupees (strings so the inputs can be empty while typing). */
type Form = Record<'baseFare' | 'perKmRate' | 'perMinuteRate' | 'minimumFare' | 'bidMinPercent' | 'bidMaxPercent' | 'commissionPercent', string> & {
  isActive: boolean;
};

const MONEY_FIELDS = ['baseFare', 'perKmRate', 'perMinuteRate', 'minimumFare'] as const;
const PERCENT_FIELDS = ['bidMinPercent', 'bidMaxPercent', 'commissionPercent'] as const;

function toForm(rule: AdminFareRule): Form {
  return {
    baseFare: String(rule.baseFare / 100),
    perKmRate: String(rule.perKmRate / 100),
    perMinuteRate: String(rule.perMinuteRate / 100),
    minimumFare: String(rule.minimumFare / 100),
    bidMinPercent: String(rule.bidMinPercent),
    bidMaxPercent: String(rule.bidMaxPercent),
    commissionPercent: String(rule.commissionPercent),
    isActive: rule.isActive,
  };
}

/** Only the fields that changed, converted back to paisa. Null if something isn't a valid number. */
function toPatch(rule: AdminFareRule, form: Form): UpdateFareRuleRequest | null {
  const patch: UpdateFareRuleRequest = {};
  for (const f of MONEY_FIELDS) {
    const paisa = Math.round(Number(form[f]) * 100);
    if (form[f].trim() === '' || !Number.isFinite(paisa) || paisa < 0) return null;
    if (paisa !== rule[f]) patch[f] = paisa;
  }
  for (const f of PERCENT_FIELDS) {
    const pct = Number(form[f]);
    if (form[f].trim() === '' || !Number.isInteger(pct)) return null;
    if (pct !== rule[f]) patch[f] = pct;
  }
  if (form.isActive !== rule.isActive) patch.isActive = form.isActive;
  return patch;
}

function FareRuleCard({ rule }: { rule: AdminFareRule }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(() => toForm(rule));
  const [saved, setSaved] = useState(false);
  const patch = toPatch(rule, form);
  const dirty = patch !== null && Object.keys(patch).length > 0;
  const inUse = rule.vehicleType === IN_USE_VEHICLE && rule.isActive;

  const save = useMutation({
    mutationFn: (p: UpdateFareRuleRequest) => api.admin.updateFareRule(rule.id, p),
    onSuccess: (updated) => {
      queryClient.setQueryData<AdminFareRule[]>(['admin', 'fare-rules'], (list = []) => list.map((r) => (r.id === updated.id ? updated : r)));
      setForm(toForm(updated));
      setSaved(true);
    },
  });

  // Live example with the values being typed (same formula as the server).
  const example = patch
    ? [2, 5].map((km) => {
        const values = { ...rule, ...patch };
        const fare = calculateFare(values, km * 1000, km * 4 * 60); // ~4 min per km in town
        // Shared rule = fixed price per seat; private = suggested price with a bargaining range.
        const price =
          rule.rideType === 'SHARED'
            ? t('shared.perSeat', { price: rupees(fare.suggestedFare) })
            : `${rupees(fare.suggestedFare)} (${rupees(fare.minFare)}–${rupees(fare.maxFare)})`;
        return t('adminApp.fares.example', { km, price });
      })
    : [];

  const field = (key: keyof Omit<Form, 'isActive'>, label: string, suffix: string) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-slate-600">{label}</span>
      <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 focus-within:border-brand">
        <input
          inputMode="decimal"
          value={form[key]}
          onChange={(e) => {
            setSaved(false);
            setForm({ ...form, [key]: e.target.value });
          }}
          className="w-full px-3 py-2 outline-none"
        />
        <span className="bg-slate-50 px-3 py-2 text-slate-500">{suffix}</span>
      </div>
    </label>
  );

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-base font-medium">{rule.name}</div>
          <div className="text-xs text-slate-500">
            {rule.vehicleType} · {rule.rideType} · {t('adminApp.fares.updated', { time: formatDateTime(rule.updatedAt) })}
          </div>
        </div>
        <Badge color={inUse ? 'green' : 'gray'}>{inUse ? t('adminApp.fares.inUse') : t('adminApp.fares.notUsed')}</Badge>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {field('baseFare', t('adminApp.fares.baseFare'), 'Rs')}
        {field('perKmRate', t('adminApp.fares.perKm'), 'Rs')}
        {field('perMinuteRate', t('adminApp.fares.perMinute'), 'Rs')}
        {field('minimumFare', t('adminApp.fares.minimumFare'), 'Rs')}
        {field('bidMinPercent', t('adminApp.fares.bidMin'), '%')}
        {field('bidMaxPercent', t('adminApp.fares.bidMax'), '%')}
        {field('commissionPercent', t('adminApp.fares.commission'), '%')}
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
        {t('adminApp.fares.active')}
      </label>

      {example.length > 0 && (
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {example.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      )}

      {save.error && <ErrorBox>{errorMessage(t, save.error)}</ErrorBox>}
      <div className="flex items-center gap-3">
        <Button disabled={!dirty} loading={save.isPending} onClick={() => patch && save.mutate(patch)}>
          {t('adminApp.fares.save')}
        </Button>
        {saved && !dirty && <span className="inline-flex items-center gap-1 text-sm text-slate-600"><Icon name="check" size={16} className="text-brand" />{t('adminApp.fares.saved')}</span>}
      </div>
    </Card>
  );
}
