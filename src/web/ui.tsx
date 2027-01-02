import { useEffect, type ReactNode } from 'react';
import { useI18n } from './prefs.ts';
import { tap, tg, inTelegram } from './telegram.ts';

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) =>
  <section className={`rounded-2xl bg-card p-4 ${className}`}>{children}</section>;
export const Title = ({ children }: { children: ReactNode }) => <h2 className="mb-3 text-[15px] font-semibold">{children}</h2>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="py-2 text-sm text-hint">{children}</p>;

export function Button({ children, onClick, kind = 'primary', disabled, className = '' }:
  { children: ReactNode; onClick(): void; kind?: 'primary' | 'soft'; disabled?: boolean; className?: string }) {
  const style = kind === 'primary' ? 'bg-accent text-on-accent' : 'bg-bg text-text';
  return <button type="button" disabled={disabled} onClick={() => { tap(); onClick(); }}
    className={`min-h-12 rounded-xl px-4 font-medium ${style} ${className}`}>{children}</button>;
}
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange(v: NoInfer<T>): void }) {
  return <div className="flex gap-1 rounded-xl bg-bg p-1">
    {options.map(([v, label]) => <button type="button" key={v} onClick={() => { tap(); onChange(v); }} aria-pressed={v === value}
      className={`min-h-10 flex-1 rounded-lg text-sm font-medium ${v === value ? 'bg-card shadow-sm' : 'text-hint'}`}>{label}</button>)}
  </div>;
}
export const Field = ({ label, children }: { label: string; children: ReactNode }) =>
  <label className="block"><span className="mb-1 block text-sm text-hint">{label}</span>{children}</label>;

export const Progress = ({ value }: { value: number }) =>
  <div className="h-2.5 overflow-hidden rounded-full bg-bg" role="progressbar" aria-valuenow={Math.round(value * 100)}>
    <div className="h-full rounded-full bg-saving transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
  </div>;

export function Sheet({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    if (!inTelegram) return;
    tg?.BackButton?.show(); tg?.BackButton?.onClick(onClose);
    return () => { tg?.BackButton?.offClick(onClose); tg?.BackButton?.hide(); };
  }, [onClose]);
  return <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/45" onClick={onClose}>
    <div role="dialog" aria-label={title} onClick={e => e.stopPropagation()}
      className="sheet max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" aria-label={t('close')} onClick={onClose} className="size-11 rounded-full bg-bg text-xl">×</button>
      </div>
      {children}
    </div>
  </div>;
}
