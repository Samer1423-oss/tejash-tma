import { loc, type CatalogApp } from '../shared/appsCatalog.ts';
import { AppIcon, PreviewCarousel } from './Previews.tsx';
import { useI18n } from './prefs.ts';
import { Button, Sheet } from './ui.tsx';

export type AppStatus = 'locked' | 'inactive' | 'active';

/** App Store uslubidagi to‘liq sahifa (bottom sheet): ikonka, karuseli, imkoniyatlar, holat, asosiy tugma. */
export function AppSheet({ app, status, onClose, onUnlock, onActivate, onEnter }:
  { app: CatalogApp; status: AppStatus; onClose(): void; onUnlock(): void; onActivate(): void; onEnter(): void }) {
  const { t, lang } = useI18n();
  const statusText = status === 'locked' ? t('store.locked') : status === 'active' ? t('store.active') : t('store.inactive');
  return <Sheet title={loc(app.name, lang)} onClose={onClose}>
    <div className="flex items-center gap-3">
      <AppIcon app={app} size={72} />
      <div className="min-w-0">
        <p className="text-sm text-hint">{loc(app.tagline, lang)}</p>
        {app.badge && <span className="mt-1 inline-block rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">{t(`store.badge.${app.badge}`)}</span>}
      </div>
    </div>
    {status === 'locked'
      ? <Button className="w-full" onClick={onUnlock}>{t('store.unlock')}</Button>
      : status === 'active'
        ? <Button className="w-full" onClick={onEnter}>{t('store.enter')}</Button>
        : <Button className="w-full" onClick={onActivate}>{t('store.activate')}</Button>}
    {status === 'locked' && <p className="text-center text-xs text-hint">{t('store.lockedNote')}</p>}
    <PreviewCarousel app={app} />
    <section><h3 className="mb-1 font-semibold">{t('store.about')}</h3><p className="text-sm text-hint">{loc(app.about, lang)}</p></section>
    <section><h3 className="mb-1 font-semibold">{t('store.features')}</h3>
      <ul className="space-y-1.5 text-sm">{app.features.map((f, i) => <li key={i} className="flex gap-2"><span className="text-saving">✓</span>{loc(f, lang)}</li>)}</ul></section>
    <dl className="grid grid-cols-2 gap-2 text-sm">
      <div className="rounded-2xl bg-bg p-3"><dt className="text-xs text-hint">{t('store.version')}</dt><dd className="font-semibold">{app.version}</dd></div>
      <div className="rounded-2xl bg-bg p-3"><dt className="text-xs text-hint">{t('store.status')}</dt><dd className="font-semibold">{app.core && status === 'active' ? t('store.coreOn') : statusText}</dd></div>
    </dl>
  </Sheet>;
}
