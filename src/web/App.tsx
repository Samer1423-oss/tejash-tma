import { useCallback, useEffect, useState } from 'react';
import { isLang, isTheme } from '../shared/i18n.ts';
import { Gate, type GateInfo, type Invite } from './Gate.tsx';
import { getPrefs, setPrefs, useI18n } from './prefs.ts';
import { EntrySheet, type SheetKind } from './sheets.tsx';
import { Analytics } from './screens/Analytics.tsx';
import { Dashboard } from './screens/Dashboard.tsx';
import { Goals } from './screens/Goals.tsx';
import { History } from './screens/History.tsx';
import { Settings } from './screens/Settings.tsx';
import { api, serverMode, useStore } from './store.ts';
import type { Rates } from '../shared/rates.ts';
import { tap, tg } from './telegram.ts';

const tabs = [['home', '⌂'], ['history', '≡'], ['goals', '◎'], ['stats', '▥']] as const;
type Tab = (typeof tabs)[number][0] | 'settings';   // sozlamalar alohida sahifa: tepadagi ⚙ tugmasi bilan ochiladi

/** Deep link: `?m=goals` (bot tugmasi) yoki Telegram `startapp=goals`. Noma'lum qiymat e'tiborsiz. */
const DEEP: Record<string, Tab> = { home: 'home', core: 'home', history: 'history', recurring: 'history', goals: 'goals', stats: 'stats', export: 'stats', settings: 'settings' };
export const deepTab = (search: string, startParam?: string | null): Tab =>
  DEEP[(new URLSearchParams(search).get('m') ?? startParam ?? '').trim().toLowerCase()] ?? 'home';

type Access = { status: 'loading' | 'open' | 'locked' | 'auth'; gate: GateInfo | null };
type Profile = { lang: string | null; theme: string | null; access: boolean; gate: GateInfo | null; invite?: Invite | null };

/** Server rejimida ruxsat va til/mavzuni serverdan oladi. Serversiz rejimda doim ochiq. */
function useAccess() {
  const [access, setAccess] = useState<Access>({ status: serverMode ? 'loading' : 'open', gate: null });
  const refresh = useCallback(async () => {
    if (!serverMode) return;
    try {
      const res = await api('profile');
      if (res.status === 401) { setAccess({ status: 'auth', gate: null }); return; }
      if (!res.ok) throw new Error();
      const p = await res.json() as Profile;
      const local = getPrefs();
      setPrefs({ ...(isLang(p.lang) ? { lang: p.lang } : {}), ...(isTheme(p.theme) ? { theme: p.theme } : {}) }, false);
      if (!p.lang || !p.theme) {   // server hali bilmasa: qurilmadagi tanlovni yuboramiz (bot shu tilda yozadi)
        void api('profile', 'PUT', { ...(p.lang ? {} : { lang: local.lang }), ...(p.theme ? {} : { theme: local.theme }) }).catch(() => {});
      }
      setAccess({ status: p.access ? 'open' : 'locked', gate: p.gate ? { ...p.gate, invite: p.invite ?? null } : null });
    } catch { setAccess({ status: 'open', gate: null }); }   // oflayn: server baribir har so‘rovda tekshiradi
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  return { ...access, refresh };
}

export function App() {
  const access = useAccess();
  const { t } = useI18n();
  if (access.status === 'loading') return <p className="p-8 text-center text-hint">{t('loading')}</p>;
  if (access.status === 'auth') return <p className="p-8 text-center text-hint">{t('notice.auth')}</p>;
  if (access.status === 'locked' && access.gate) return <Gate gate={access.gate} onGranted={() => void access.refresh()} />;
  return <Main />;
}

function Main() {
  const { t } = useI18n();
  const { state, status, mutate } = useStore();
  const [tab, setTab] = useState<Tab>(() => deepTab(window.location.search, tg?.initDataUnsafe.start_param));
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const close = useCallback(() => setSheet(null), []);
  const auto = serverMode && !!state && state.settings.autoRate !== false;
  useEffect(() => {   // Markaziy bank kursi: yangi yozuvlar uchun sozlamani yangilaydi (eski yozuvlar o'z kursida qoladi)
    if (!auto) return;
    void api('rates').then(r => r.ok ? r.json() as Promise<Rates> : null).then(r => {
      if (!r) return;
      mutate(st => {
        const { rate, rubRate, rateDate } = st.settings;
        if (Math.abs(rate - r.usd) < 0.005 && Math.abs((rubRate ?? 0) - r.rub) < 0.0005 && rateDate === r.date) return st;
        return { ...st, settings: { ...st.settings, rate: r.usd, rubRate: r.rub, rateDate: r.date } };
      });
    }).catch(() => { /* qo'lda kiritilgan kurs ishlaydi */ });
  }, [auto, mutate]);
  const notices = { demo: t('notice.demo'), offline: t('notice.offline'), auth: t('notice.auth'), locked: t('notice.locked'), saved: '', saving: '' };

  if (!state) return <p className="p-8 text-center text-hint">{status === 'auth' || status === 'locked' ? notices[status] : t('loading')}</p>;
  const props = { state, mutate, open: setSheet };

  return <>
    <main key={tab} className="screen mx-auto max-w-md space-y-3 p-3 pb-32">
      {notices[status] && <p className="text-center text-xs text-hint">{notices[status]}</p>}
      {tab === 'settings'
        ? <header className="flex items-center gap-2"><button type="button" aria-label={t('close')} onClick={() => { tap(); setTab('home'); }} className="btn-soft size-11 flex-none rounded-full text-xl">←</button>
            <h1 className="text-xl font-semibold">{t('tab.settings')}</h1></header>
        : <header className="flex justify-end"><button type="button" aria-label={t('tab.settings')} onClick={() => { tap(); setTab('settings'); window.scrollTo(0, 0); }} className="btn-soft size-11 rounded-full text-xl">⚙</button></header>}
      {tab === 'home' && <Dashboard {...props} />}
      {tab === 'history' && <History {...props} />}
      {tab === 'goals' && <Goals {...props} />}
      {tab === 'stats' && <Analytics state={state} />}
      {tab === 'settings' && <Settings state={state} mutate={mutate} />}
    </main>
    {tab !== 'settings' && <nav className="fixed inset-x-0 bottom-0 z-10 px-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]">
      <div className="glass-nav mx-auto flex max-w-md gap-1 rounded-3xl p-1.5">
        {tabs.map(([id, icon]) => <button type="button" key={id} onClick={() => { tap(); setTab(id); window.scrollTo(0, 0); }} aria-current={tab === id}
          className={`flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl text-[11px] font-medium ${tab === id ? 'bg-accent/15 text-accent' : 'text-hint'}`}>
          <span className="text-xl leading-6">{icon}</span>{t(`tab.${id}`)}</button>)}
      </div>
    </nav>}
    {sheet && <EntrySheet key={sheet} kind={sheet} state={state} mutate={mutate} onClose={close} />}
  </>;
}
