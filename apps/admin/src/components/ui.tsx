/** Small reusable pieces styled with Tailwind classes. */
import { type ButtonHTMLAttributes, type ReactNode, useState } from 'react';
import type { DriverVerificationStatus, RideStatus } from '@autoride/types';

type Variant = 'primary' | 'danger' | 'secondary' | 'ghost';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-200',
};

export function Button({
  variant = 'primary',
  loading,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  // Tailwind can't override p-5 with a later p-0, so only add padding when the caller didn't ask for p-0.
  const padding = /(^|\s)p-0(\s|$)/.test(className) ? '' : 'p-5';
  return <div className={`rounded-xl border border-slate-200 bg-white shadow-sm ${padding} ${className}`}>{children}</div>;
}

export function Spinner({ small }: { small?: boolean }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${small ? 'h-4 w-4' : 'h-8 w-8 text-brand'}`}
    />
  );
}

export function PageLoading() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Spinner />
    </div>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{children}</div>;
}

export function Badge({ children, color }: { children: ReactNode; color: 'green' | 'yellow' | 'red' | 'gray' | 'blue' }) {
  const colors = {
    green: 'bg-green-100 text-green-800',
    yellow: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-800',
    gray: 'bg-slate-100 text-slate-700',
    blue: 'bg-blue-100 text-blue-800',
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${colors[color]}`}>{children}</span>;
}

export const STATUS_COLORS: Record<DriverVerificationStatus, 'green' | 'yellow' | 'red' | 'gray' | 'blue'> = {
  PENDING_DOCUMENTS: 'gray',
  PENDING_REVIEW: 'yellow',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'red',
};

type BadgeColor = 'green' | 'yellow' | 'red' | 'gray' | 'blue';

export const RIDE_STATUS_COLORS: Record<RideStatus, BadgeColor> = {
  REQUESTED: 'blue',
  BIDDING: 'blue',
  DRIVER_ASSIGNED: 'yellow',
  DRIVER_ARRIVING: 'yellow',
  ARRIVED: 'yellow',
  IN_PROGRESS: 'yellow',
  COMPLETED: 'green',
  CANCELLED_BY_RIDER: 'red',
  CANCELLED_BY_DRIVER: 'red',
  CANCELLED_BY_ADMIN: 'red',
  NO_DRIVER_FOUND: 'gray',
  EXPIRED: 'gray',
};

/** ★★★★☆ */
export function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span className="whitespace-nowrap text-amber-500" title={value.toFixed(1)}>
      {'★'.repeat(full)}
      <span className="text-slate-300">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

/** A big number with a label (dashboard / detail cards). */
export function Stat({ label, value, accent = 'text-slate-900', sub }: { label: string; value: ReactNode; accent?: string; sub?: ReactNode }) {
  return (
    <Card className="h-full">
      <div className="text-sm font-semibold text-slate-500">{label}</div>
      <div className={`mt-2 text-3xl font-extrabold ${accent}`}>{value}</div>
      {sub ? <div className="mt-1 text-xs text-slate-500">{sub}</div> : null}
    </Card>
  );
}

/** Tab-like filter buttons. */
export function FilterTabs<T extends string>({ value, options, onChange }: { value: T | null; options: Array<{ value: T | null; label: string }>; onChange: (v: T | null) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.label}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${value === o.value ? 'bg-brand text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A small dialog that asks for a reason/note and confirms.
 * Usage: <ReasonDialog open title=… onConfirm={(text) => …} onClose={…} />
 */
export function ReasonDialog(props: {
  open: boolean;
  title: string;
  hint: string;
  confirmLabel: string;
  cancelLabel: string;
  loading?: boolean;
  onConfirm: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={props.onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">{props.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{props.hint}</p>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          className="mt-4 w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-brand"
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={props.onClose}>
            {props.cancelLabel}
          </Button>
          <Button
            variant="danger"
            loading={props.loading}
            disabled={text.trim().length < 3}
            onClick={() => props.onConfirm(text.trim())}
          >
            {props.confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
