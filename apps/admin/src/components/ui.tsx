/**
 * Small reusable pieces styled with Tailwind classes.
 * Quiet by default: white surfaces, hairline borders, one green for the main action.
 * Colour only carries meaning (red = danger / SOS, small status dots).
 */
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useState } from 'react';
import type { DriverVerificationStatus, RideStatus } from '@autoride/types';
import { Icon } from './icons';

type Variant = 'primary' | 'danger' | 'secondary' | 'ghost';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  secondary: 'border border-slate-200 bg-white text-slate-900 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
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
      className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  // Tailwind can't override p-5 with a later p-0, so only add padding when the caller didn't ask for p-0.
  const padding = /(^|\s)p-0(\s|$)/.test(className) ? '' : 'p-5';
  return <div className={`rounded-xl border border-slate-200 bg-white ${padding} ${className}`}>{children}</div>;
}

/** Page title with optional controls on the right. */
export function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-medium tracking-tight text-slate-900">{title}</h1>
      {children}
    </div>
  );
}

/** Section title inside a page. */
export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-base font-medium text-slate-900">{children}</h2>
      {right}
    </div>
  );
}

export function Spinner({ small }: { small?: boolean }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${small ? 'h-4 w-4' : 'h-6 w-6 text-slate-400'}`}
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
  return <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{children}</div>;
}

type BadgeColor = 'green' | 'yellow' | 'red' | 'gray' | 'blue';

const DOT: Record<BadgeColor, string> = {
  green: 'bg-brand',
  yellow: 'bg-amber-500',
  red: 'bg-red-600',
  gray: 'bg-slate-400',
  blue: 'bg-sky-700',
};

/** A status: quiet text with a small coloured dot that carries the meaning. */
export function Badge({ children, color }: { children: ReactNode; color: BadgeColor }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[color]}`} />
      {children}
    </span>
  );
}

export const STATUS_COLORS: Record<DriverVerificationStatus, BadgeColor> = {
  PENDING_DOCUMENTS: 'gray',
  PENDING_REVIEW: 'yellow',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'red',
};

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

/** A rating as one star and the number, e.g. ★ 4.6. Under 4 reads in red. */
export function Stars({ value }: { value: number }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap ${value > 0 && value < 4 ? 'text-red-700' : 'text-slate-900'}`}>
      <Icon name="star" size={14} className="fill-amber-400 text-amber-500" />
      {value > 0 ? value.toFixed(1) : '—'}
    </span>
  );
}

/**
 * A number with a label. Standalone it is a card; inside <StatGrid> it is one cell.
 * `tone="danger"` is the only colour: for a number that needs action now.
 */
export function Stat({ label, value, tone, sub, bare }: { label: string; value: ReactNode; tone?: 'danger' | 'brand'; sub?: ReactNode; bare?: boolean }) {
  const body = (
    <>
      <div className="text-sm text-slate-600">{label}</div>
      <div className={`mt-2 text-[28px] font-medium leading-none tracking-tight ${tone === 'danger' ? 'text-red-700' : tone === 'brand' ? 'text-brand' : 'text-slate-900'}`}>
        {value}
      </div>
      {sub ? <div className="mt-2 text-xs text-slate-500">{sub}</div> : null}
    </>
  );
  return bare ? <div className="h-full p-5">{body}</div> : <Card className="h-full">{body}</Card>;
}

/** Several stats in one card, split by hairlines. Cells may be links (they get a hover). */
export function StatGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 [&>*]:bg-white [&>a:hover]:bg-slate-50 ${className}`}>
      {children}
    </div>
  );
}

/** Segmented filter. */
export function FilterTabs<T extends string>({ value, options, onChange }: { value: T | null; options: Array<{ value: T | null; label: string }>; onChange: (v: T | null) => void }) {
  return (
    <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 [scrollbar-width:none]">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.label}
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${active ? 'bg-white text-slate-900 shadow-[0_0_0_1px_var(--color-slate-200)]' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A label above a value (detail pages). */
export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-sm text-slate-900">{value}</span>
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
  useEscape(props.open, props.onClose);
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={props.onClose}>
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_32px_rgba(25,27,25,0.12)]" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-medium">{props.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{props.hint}</p>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          className="mt-4 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-brand"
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

/** Close on Escape while a dialog is open. */
export function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

/**
 * "Are you sure?" in the panel's own look, instead of the browser's confirm().
 * Usage: <ConfirmDialog open title=… confirmLabel=… cancelLabel=… onConfirm={…} onClose={…} />
 */
export function ConfirmDialog(props: {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  useEscape(props.open, props.onClose);
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" onClick={props.onClose}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_32px_rgba(25,27,25,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="text-lg font-medium text-slate-900">
          {props.title}
        </h2>
        {props.message ? <div className="mt-2 text-sm leading-relaxed text-slate-600">{props.message}</div> : null}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={props.onClose} autoFocus>
            {props.cancelLabel}
          </Button>
          <Button variant={props.tone === 'danger' ? 'danger' : 'primary'} loading={props.loading} onClick={props.onConfirm}>
            {props.confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
