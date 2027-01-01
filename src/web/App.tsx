import { useCallback, useState } from 'react';
import { EntrySheet, type SheetKind } from './sheets.tsx';
import { Analytics } from './screens/Analytics.tsx';
import { Dashboard } from './screens/Dashboard.tsx';
import { Goals } from './screens/Goals.tsx';
import { History } from './screens/History.tsx';
import { Settings } from './screens/Settings.tsx';
import { useStore } from './store.ts';
import { tap } from './telegram.ts';

const tabs = [['home', '⌂', 'Asosiy'], ['history', '≡', 'Yozuvlar'], ['goals', '◎', 'Maqsadlar'], ['stats', '▥', 'Tahlil'], ['settings', '⚙', 'Sozlama']] as const;
type Tab = (typeof tabs)[number][0];
const notices = { demo: 'Demo rejim: ma’lumot faqat shu brauzerda.', offline: 'Aloqa yo‘q. O‘zgarishlar qurilmada turibdi, keyin yuboriladi.',
  auth: 'Sessiya eskirgan. Ilovani yopib, qayta oching.', saved: '', saving: '' };

export function App() {
  const { state, status, mutate } = useStore();
  const [tab, setTab] = useState<Tab>('home');
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const close = useCallback(() => setSheet(null), []);

  if (!state) return <p className="p-8 text-center text-hint">{status === 'auth' ? notices.auth : 'Yuklanmoqda…'}</p>;
  const props = { state, mutate, open: setSheet };

  return <>
    <main key={tab} className="screen mx-auto max-w-md space-y-3 p-3 pb-28">
      {notices[status] && <p className="text-center text-xs text-hint">{notices[status]}</p>}
      {tab === 'home' && <Dashboard {...props} />}
      {tab === 'history' && <History {...props} />}
      {tab === 'goals' && <Goals {...props} />}
      {tab === 'stats' && <Analytics state={state} />}
      {tab === 'settings' && <Settings state={state} mutate={mutate} />}
    </main>
    <nav className="fixed inset-x-0 bottom-0 z-10 bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md">
        {tabs.map(([id, icon, label]) => <button type="button" key={id} onClick={() => { tap(); setTab(id); window.scrollTo(0, 0); }} aria-current={tab === id}
          className={`flex min-h-16 flex-1 flex-col items-center justify-center text-[11px] ${tab === id ? 'text-accent' : 'text-hint'}`}>
          <span className="text-xl leading-6">{icon}</span>{label}</button>)}
      </div>
    </nav>
    {sheet && <EntrySheet key={sheet} kind={sheet} state={state} mutate={mutate} onClose={close} />}
  </>;
}
