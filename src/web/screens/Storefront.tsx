import { useMemo, useState } from 'react';
import { CATALOG, CATEGORIES, loc, searchApps, type CatalogApp, type CategoryId } from '../../shared/appsCatalog.ts';
import type { AppStatus } from '../AppSheet.tsx';
import { AppIcon } from '../Previews.tsx';
import { useI18n } from '../prefs.ts';
import { tap } from '../telegram.ts';
import { Button, Card } from '../ui.tsx';

/** Do‘kon bosh sahifasi: qidiruv, kategoriya tablari, modul kartochkalari. */
export function Storefront({ statusOf, onSelect, onAction, onSettings, onUnlock, locked }:
  { statusOf(a: CatalogApp): AppStatus; onSelect(a: CatalogApp): void; onAction(a: CatalogApp): void; onSettings?(): void; onUnlock?(): void; locked: boolean }) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | CategoryId>('all');
  const list = useMemo(() => searchApps(CATALOG.filter(a => cat === 'all' || a.category === cat), query, lang), [cat, query, lang]);
  const mine = list.filter(a => statusOf(a) === 'active'), rest = list.filter(a => statusOf(a) !== 'active');

  const card = (a: CatalogApp) => {
    const st = statusOf(a);
    return <li key={a.id}>
      <div role="button" tabIndex={0} onClick={() => { tap(); onSelect(a); }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(a); } }}
        className="glass flex w-full cursor-pointer items-center gap-3 rounded-3xl p-3 text-left">
        <AppIcon app={a} />
        <span className="min-w-0 flex-1">
          <b className="block leading-tight">{loc(a.name, lang)}</b>
          {a.badge && <span className="mt-1 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">{t(`store.badge.${a.badge}`)}</span>}
          <span className="mt-0.5 block text-xs text-hint">{loc(a.tagline, lang)}</span>
        </span>
        <button type="button" onClick={e => { e.stopPropagation(); tap(); onAction(a); }}
          className={`min-h-10 flex-none rounded-full px-4 text-sm font-semibold ${st === 'active' ? 'btn-primary' : st === 'inactive' ? 'btn-saving' : 'btn-soft text-hint'}`}>
          {st === 'locked' ? `🔒 ${t('store.locked')}` : st === 'active' ? t('store.open') : t('store.activate')}</button>
      </div>
    </li>;
  };

  return <>
    <header className="flex items-center justify-between gap-2">
      <h1 className="text-3xl font-semibold">{t('store.title')}</h1>
      {onSettings && <button type="button" aria-label={t('store.settings')} onClick={() => { tap(); onSettings(); }} className="btn-soft size-11 flex-none rounded-full text-xl">⚙</button>}
    </header>
    <input type="search" placeholder={t('store.search')} aria-label={t('store.search')} value={query} onChange={e => setQuery(e.target.value)} />
    <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3" role="tablist">
      {CATEGORIES.map(c => <button type="button" role="tab" key={c.id} aria-selected={cat === c.id} onClick={() => { tap(); setCat(c.id); }}
        className={`min-h-10 flex-none rounded-full px-4 text-sm font-medium ${cat === c.id ? 'btn-primary' : 'btn-soft text-hint'}`}>{t(c.key)}</button>)}
    </div>
    {locked && <Card className="space-y-2"><p className="text-sm">{t('store.lockedBanner')}</p>{onUnlock && <Button className="w-full" onClick={onUnlock}>{t('store.unlock')}</Button>}</Card>}
    {!list.length && <p className="py-6 text-center text-sm text-hint">{t('store.none')}</p>}
    {mine.length > 0 && <section aria-label={t('store.mine')} className="space-y-2"><h2 className="eyebrow text-hint">{t('store.mine')}</h2><ul className="space-y-2">{mine.map(card)}</ul></section>}
    {rest.length > 0 && <section aria-label={t('store.all')} className="space-y-2">{mine.length > 0 && <h2 className="eyebrow text-hint">{t('store.all')}</h2>}<ul className="space-y-2">{rest.map(card)}</ul></section>}
  </>;
}
