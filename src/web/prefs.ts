import { useCallback, useSyncExternalStore } from 'react';
import { DEFAULT_LANG, isLang, isTheme, langFromTelegram, t as translate, type Key, type Lang, type Theme } from '../shared/i18n.ts';
import { api, serverMode } from './store.ts';
import { tg } from './telegram.ts';

export interface Prefs { lang: Lang; theme: Theme }
const LS = 'tejash:prefs';

function load(): Prefs {
  let saved: Partial<Prefs> = {};
  try { saved = JSON.parse(localStorage.getItem(LS) ?? '{}'); } catch { /* yo‘q */ }
  return {
    lang: isLang(saved.lang) ? saved.lang : langFromTelegram(tg?.initDataUnsafe.user?.language_code ?? navigator.language) ?? DEFAULT_LANG,
    theme: isTheme(saved.theme) ? saved.theme : 'auto',
  };
}
let prefs = load();
const listeners = new Set<() => void>();

function apply() {
  const root = document.documentElement;
  root.dataset.theme = prefs.theme;
  root.lang = prefs.lang === 'uz-cyrl' ? 'uz-Cyrl' : prefs.lang;
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();   // Telegram sarlavhasini mavzuga moslash
  if (/^#[0-9a-f]{6}$/i.test(bg)) { try { tg?.setHeaderColor?.(bg); tg?.setBackgroundColor?.(bg); } catch { /* eski versiya */ } }
}
apply();
window.addEventListener('load', apply);   // CSS yuklangach sarlavha rangini qayta moslaydi

/** remote=true bo‘lsa serverga ham yoziladi (bot shu tilda yozadi). */
export function setPrefs(patch: Partial<Prefs>, remote = true) {
  const next = { ...prefs, ...patch };
  if (next.lang === prefs.lang && next.theme === prefs.theme) return;
  prefs = next;
  try { localStorage.setItem(LS, JSON.stringify(prefs)); } catch { /* joy yo‘q */ }
  apply();
  listeners.forEach(l => l());
  if (remote && serverMode) void api('profile', 'PUT', patch).catch(() => { /* keyingi safar */ });
}
export const getPrefs = () => prefs;
export const usePrefs = () => useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb); }; }, getPrefs);

export function useI18n() {
  const { lang } = usePrefs();
  const t = useCallback((key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  return { t, lang };
}
