import { useCallback, useState, type ReactNode } from 'react';
import { loc, type CatalogApp } from '../shared/appsCatalog.ts';
import type { State } from '../shared/types.ts';
import { useI18n } from './prefs.ts';
import { Dashboard } from './screens/Dashboard.tsx';
import { Goals } from './screens/Goals.tsx';
import { History } from './screens/History.tsx';
import { Recurring } from './screens/Recurring.tsx';
import { Report } from './screens/Report.tsx';
import { Reserve } from './screens/Reserve.tsx';
import { EntrySheet, type SheetKind } from './sheets.tsx';
import type { Mutate } from './store.ts';
import { tap } from './telegram.ts';
import { Segmented } from './ui.tsx';

type P = { state: State; mutate: Mutate; open(k: SheetKind): void };
/** Katalogdagi modul id → ekran. Yangi modul qo‘shilganda shu yerga ulanadi. */
function Core(p: P) {
  const { t } = useI18n();
  const [tab, setTab] = useState<'home' | 'history'>('home');
  return <><Segmented value={tab} onChange={setTab} options={[['home', t('tab.home')], ['history', t('tab.history')]]} />
    {tab === 'home' ? <Dashboard {...p} /> : <History {...p} only="list" />}</>;
}
export const MODULE_SCREENS: Record<string, (p: P) => ReactNode> = {
  core: p => <Core {...p} />,
  reserve: p => <Reserve {...p} />,
  recurring: p => <Recurring {...p} />,
  goals: p => <Goals {...p} />,
  export: p => <Report state={p.state} />,
};

/** Modul to‘liq ekranda: tepada «←» va sarlavha, ichida modul ekrani. */
export function ModuleHost({ app, state, mutate, onBack }: { app: CatalogApp; state: State; mutate: Mutate; onBack(): void }) {
  const { t, lang } = useI18n();
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const close = useCallback(() => setSheet(null), []);
  const render = MODULE_SCREENS[app.id];
  return <>
    <header className="sticky top-0 z-10 -mx-3 flex items-center gap-2 px-3 py-2 backdrop-blur">
      <button type="button" aria-label={t('store.back')} onClick={() => { tap(); onBack(); window.scrollTo(0, 0); }} className="btn-soft size-11 flex-none rounded-full text-xl">←</button>
      <h1 className="truncate text-xl font-semibold">{loc(app.name, lang)}</h1>
    </header>
    <div key={app.id} className="screen space-y-3">{render ? render({ state, mutate, open: setSheet }) : null}</div>
    {sheet && <EntrySheet key={sheet} kind={sheet} state={state} mutate={mutate} onClose={close} />}
  </>;
}
