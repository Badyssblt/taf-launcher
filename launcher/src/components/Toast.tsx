import { AlertCircle, Check } from 'lucide-react';
import { useStore } from '../store';

export function Toast() {
  const toast = useStore((s) => s.toast);
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50">
      <div
        role={toast.kind === 'error' ? 'alert' : 'status'}
        className={`flex max-w-sm items-start gap-2.5 rounded-[10px] border px-4 py-3 text-[14px] ${toast.kind === 'error' ? 'border-[var(--danger-border)]' : 'border-banner-line'} bg-surface`}
      >
        {toast.kind === 'error' ? <AlertCircle size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-danger" /> : <Check size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-accent-text" />}
        {toast.text}
      </div>
    </div>
  );
}
