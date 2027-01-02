import { loc, type CatalogApp, type IconName, type PreviewKind, type Tint } from '../shared/appsCatalog.ts';
import { useI18n } from './prefs.ts';

export const tintBg: Record<Tint, string> = { accent: 'bg-accent/20 text-accent', income: 'bg-income/20 text-income', saving: 'bg-saving/20 text-saving', expense: 'bg-expense/20 text-expense' };

const ICONS: Record<IconName, string> = {
  home: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6zM9 12l2 2 4-4',
  repeat: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  download: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
};
/** Modul ikonkasi: rangli kvadrat ichida chiziqli SVG belgi. */
export const AppIcon = ({ app, size = 56 }: { app: CatalogApp; size?: number }) =>
  <span aria-hidden className={`flex flex-none items-center justify-center rounded-[26%] ${tintBg[app.tint]}`} style={{ width: size, height: size }}>
    <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[app.icon]} /></svg>
  </span>;

const Bar = ({ v, cls = 'bg-saving' }: { v: number; cls?: string }) =>
  <div className="h-2 overflow-hidden rounded-full bg-bg"><div className={`h-full rounded-full ${cls}`} style={{ width: `${v}%` }} /></div>;

/** Namuna ma’lumotli mini-ko‘rinishlar (haqiqiy foydalanuvchi ma’lumoti emas). Mavzu ranglaridan foydalanadi. */
function Mock({ kind }: { kind: PreviewKind }) {
  switch (kind) {
    case 'balance': return <div className="space-y-3">
      <div><p className="eyebrow text-hint">•••</p><p className="hero-num text-3xl leading-tight">8 660 000</p></div>
      <div className="grid grid-cols-3 gap-1.5">{(['bg-income', 'bg-expense', 'bg-saving'] as const).map((c, i) =>
        <div key={c} className="rounded-xl bg-bg p-2"><i className={`mb-1 block size-2 rounded-full ${c}`} /><p className="text-[11px] font-semibold">{['13,4M', '3,1M', '1,6M'][i]}</p></div>)}</div>
      <Bar v={70} cls="bg-accent" /></div>;
    case 'progress': return <div className="space-y-3"><p className="hero-num text-4xl">112%</p><Bar v={100} cls="bg-accent" />
      <div className="space-y-1.5">{[60, 85, 100].map(v => <Bar key={v} v={v} cls="bg-income" />)}</div></div>;
    case 'reserve': return <div className="space-y-3">
      <div className="flex gap-1.5">{[10, 15, 20].map(p => <span key={p} className={`flex-1 rounded-xl py-2 text-center text-sm font-semibold ${p === 15 ? 'btn-primary' : 'bg-bg text-hint'}`}>{p}%</span>)}</div>
      <p className="hero-num text-3xl">750 000</p><Bar v={45} /></div>;
    case 'calendar': return <div className="space-y-2">
      <div className="grid grid-cols-7 gap-1">{Array.from({ length: 28 }, (_, i) => i + 1).map(d =>
        <span key={d} className={`relative flex aspect-square items-center justify-center rounded-md text-[9px] ${[5, 15].includes(d) ? 'bg-accent/25 font-semibold' : 'bg-bg text-hint'}`}>{d}
          {d === 5 && <i className="absolute bottom-0.5 size-1 rounded-full bg-expense" />}{d === 15 && <i className="absolute bottom-0.5 size-1 rounded-full bg-income" />}</span>)}</div>
      <Bar v={55} cls="bg-expense" /><Bar v={80} cls="bg-income" /></div>;
    case 'goals': return <div className="space-y-3">{[[72, 'bg-saving'], [40, 'bg-accent'], [15, 'bg-income']].map(([v, c]) =>
      <div key={String(v)} className="space-y-1"><div className="flex justify-between text-[11px] text-hint"><span>•••</span><b className="text-text">{v}%</b></div><Bar v={Number(v)} cls={String(c)} /></div>)}</div>;
    case 'export': return <div className="space-y-2">{['CSV', 'JSON'].map(f =>
      <div key={f} className="flex items-center justify-between rounded-xl bg-bg p-3 text-sm font-semibold">{f}<span className="text-income">⇩</span></div>)}
      <Bar v={100} cls="bg-income" /></div>;
    case 'bars': return <div className="flex h-36 items-end gap-1.5">{[50, 30, 80, 45, 70, 90].map((h, i) =>
      <div key={i} className="flex flex-1 items-end justify-center gap-0.5" style={{ height: '100%' }}>
        <i className="w-1/3 rounded-t bg-income" style={{ height: `${h}%` }} /><i className="w-1/3 rounded-t bg-expense" style={{ height: `${h * 0.6}%` }} /></div>)}</div>;
  }
}

/** Karuseli: har slayd namuna ma’lumotli mini-ekran. */
export function PreviewCarousel({ app }: { app: CatalogApp }) {
  const { t, lang } = useI18n();
  return <div className="-mx-4">
    <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1" role="list" aria-label={t('store.preview')}>
      {app.previews.map(p => <figure key={p.kind} role="listitem" className="m-0 w-52 flex-none snap-center">
        <div className="glass h-56 rounded-3xl p-4"><Mock kind={p.kind} /></div>
        <figcaption className="mt-1.5 text-center text-xs text-hint">{loc(p.caption, lang)} · {t('store.sample')}</figcaption>
      </figure>)}
    </div>
  </div>;
}
