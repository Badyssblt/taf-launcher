import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { GameStatus } from '../lib/api';
import { statusLabel } from '../store';

type Variant = 'primary' | 'secondary' | 'danger' | 'running';

export function Button({
  variant = 'secondary',
  size,
  loading,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'lg'; loading?: boolean }) {
  const v = { primary: 'btn-primary', secondary: 'btn-secondary', danger: 'btn-danger', running: 'btn-running' }[variant];
  return (
    <button type="button" {...rest} disabled={rest.disabled || loading} className={`btn ${v} ${size ?? ''} ${className}`}>
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function IconButton({ label, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={`icon-btn ${className}`}>
      {children}
    </button>
  );
}

export function Switch({ checked, onChange, labelledBy, label }: { checked: boolean; onChange: (v: boolean) => void; labelledBy?: string; label?: string }) {
  return (
    <button type="button" role="switch" className="switch" aria-checked={checked} aria-labelledby={labelledBy} aria-label={label} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: T;
  options: { value: T; label: ReactNode; sub?: ReactNode; disabled?: boolean }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`seg ${className}`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className="flex min-h-9 flex-col items-center justify-center gap-px px-2 py-1.5 text-[13px] font-semibold"
        >
          {o.label}
          {o.sub !== undefined && <span className="mono text-[11px] font-normal text-fg-3">{o.sub}</span>}
        </button>
      ))}
    </div>
  );
}

export function StatusDot({ status }: { status: GameStatus }) {
  return (
    <span className="status" data-s={status}>
      {statusLabel[status]}
    </span>
  );
}

export function ProgressBar({ value, indeterminate }: { value: number; indeterminate?: boolean }) {
  return (
    <div className="relative h-1 w-full overflow-hidden rounded-sm bg-surface-2">
      {indeterminate ? (
        <div className="animate-slide absolute inset-y-0 left-0 w-2/5 rounded-sm bg-accent-text" />
      ) : (
        <div className="h-full bg-accent-text transition-[width] duration-200 ease-linear" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
      )}
    </div>
  );
}

/** Rendu minimal de notes de version : titres (#), listes (- ou *) et paragraphes. */
export function Notes({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    out.push(
      <ul key={out.length} className="m-0 flex list-disc flex-col gap-1 pl-[18px]">
        {list.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^<!--.*-->$/.test(line)) continue; // reperes techniques (ex. commit source), jamais affiches
    if (/^[-*]\s+/.test(line)) list.push(line.replace(/^[-*]\s+/, ''));
    else {
      flush();
      if (/^#{1,6}\s+/.test(line)) out.push(<h4 key={out.length} className="m-0 pt-1 text-[13px] font-semibold text-fg">{line.replace(/^#{1,6}\s+/, '')}</h4>);
      else if (line) out.push(<p key={out.length} className="m-0">{line}</p>);
    }
  }
  flush();
  return <div className="flex max-w-[68ch] flex-col gap-1.5 text-[13px] text-fg-2">{out}</div>;
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="lbl" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export const Panel = ({ children, className = '', as: Tag = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'aside' }) => (
  <Tag className={`panel ${className}`}>{children}</Tag>
);

export function Avatar({ name, size = 32, color, presence }: { name: string; size?: number; color?: string; presence?: 'game' | 'online' | 'away' | 'offline' }) {
  const palette = ['#5B4BC4', '#1F7A6B', '#B4532A', '#3D6FB8', '#8A4F7D', '#55595F', '#7A6A1F'];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span aria-hidden="true" className="av" style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: color ?? palette[h % palette.length] }}>
      {name.slice(0, 1).toUpperCase()}
      {presence && <span className="presence" data-p={presence} />}
    </span>
  );
}
