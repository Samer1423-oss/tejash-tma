import { useCallback, useEffect, useMemo, useState } from 'react';
import { activeIds, findApp, parseDeepLink, type CatalogApp } from '../shared/appsCatalog.ts';
import { isLang, isTheme } from '../shared/i18n.ts';
import { Gate, type GateInfo, type Invite } from './Gate.tsx';
import { getPrefs, setPrefs, useI18n } from './prefs.ts';
import { AppSheet, type AppStatus } from './AppSheet.tsx';
import { ModuleHost } from './ModuleHost.tsx';
import { Settings } from './screens/Settings.tsx';
import { Storefront } from './screens/Storefront.tsx';
import { api, serverMode, useStore } from './store.ts';
import type { Rates } from '../shared/rates.ts';
import { tap, tg } from './telegram.ts';
import { Sheet } from './ui.tsx';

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
  if (access.status === 'locked' && access.gate) return <Lobby gate={access.gate} onGranted={() => void access.refresh()} />;
  return <Main />;
}

const deepLink = () => parseDeepLink(window.location.search, tg?.initDataUnsafe.start_param);

/** Ruxsati yo‘q foydalanuvchi: katalogni ko‘radi, modul tanlasa to‘lov/kod oynasi chiqadi. */
function Lobby({ gate, onGranted }: { gate: GateInfo; onGranted(): void }) {
  const { t } = useI18n();
  const [sel, setSel] = useState<CatalogApp | null>(() => findApp(deepLink()) ?? null);
  const [gateOpen, setGateOpen] = useState(false);
  const unlock = () => setGateOpen(true);
  return <>
    <main className="screen mx-auto max-w-md space-y-3 p-3 pb-10">
      <Storefront locked statusOf={() => 'locked'} onSelect={setSel} onAction={setSel} onUnlock={unlock} />
    </main>
    {gateOpen
      ? <Sheet title={t('store.unlock')} onClose={() => setGateOpen(false)}><Gate gate={gate} embedded onGranted={onGranted} /></Sheet>
      : sel && <AppSheet app={sel} status="locked" onClose={() => setSel(null)} onUnlock={unlock} onActivate={unlock} onEnter={unlock} />}
  </>;
}

type View = { t: 'store' } | { t: 'module'; id: string } | { t: 'settings' };

function Main() {
  const { t } = useI18n();
  const { state, status, mutate } = useStore();
  const [view, setView] = useState<View>({ t: 'store' });
  const [sel, setSel] = useState<CatalogApp | null>(null);
  const deep = useMemo(deepLink, []);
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
  const [deepDone, setDeepDone] = useState(false);
  useEffect(() => {   // deep link: faol modul to‘g‘ridan-to‘g‘ri ochiladi, aks holda uning sahifasi (faollashtirish uchun)
    if (!state || deepDone) return;
    setDeepDone(true);
    const app = findApp(deep);
    if (!app) return;
    if (activeIds(state).has(app.id)) setView({ t: 'module', id: app.id }); else setSel(app);
  }, [state, deep, deepDone]);
  const notices = { demo: t('notice.demo'), offline: t('notice.offline'), auth: t('notice.auth'), locked: t('notice.locked'), saved: '', saving: '' };

  if (!state) return <p className="p-8 text-center text-hint">{status === 'auth' || status === 'locked' ? notices[status] : t('loading')}</p>;
  const active = activeIds(state);
  const statusOf = (a: CatalogApp): AppStatus => active.has(a.id) ? 'active' : 'inactive';
  const activate = (a: CatalogApp) => mutate(s => ({ ...s, modules: [...new Set([...(s.modules ?? []), a.id])] }));
  const enter = (a: CatalogApp) => { setSel(null); setView({ t: 'module', id: a.id }); window.scrollTo(0, 0); };
  const act = (a: CatalogApp) => statusOf(a) === 'active' ? enter(a) : activate(a);
  const moduleApp = view.t === 'module' ? findApp(view.id) : undefined;

  return <>
    <main className="screen mx-auto max-w-md space-y-3 p-3 pb-10">
      {notices[status] && <p className="text-center text-xs text-hint">{notices[status]}</p>}
      {view.t === 'store' && <Storefront locked={false} statusOf={statusOf} onSelect={setSel} onAction={act} onSettings={() => setView({ t: 'settings' })} />}
      {moduleApp && <ModuleHost app={moduleApp} state={state} mutate={mutate} onBack={() => setView({ t: 'store' })} />}
      {view.t === 'settings' && <>
        <header className="flex items-center gap-2"><button type="button" aria-label={t('store.back')} onClick={() => { tap(); setView({ t: 'store' }); }} className="btn-soft size-11 flex-none rounded-full text-xl">←</button>
          <h1 className="text-xl font-semibold">{t('store.settings')}</h1></header>
        <Settings state={state} mutate={mutate} />
      </>}
    </main>
    {sel && <AppSheet app={sel} status={statusOf(sel)} onClose={() => setSel(null)} onUnlock={() => setSel(null)}
      onActivate={() => activate(sel)} onEnter={() => enter(sel)} />}
  </>;
}
