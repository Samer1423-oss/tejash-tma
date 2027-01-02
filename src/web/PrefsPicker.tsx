import { LANG_IDS, LANG_NAMES, THEME_IDS, type Theme } from '../shared/i18n.ts';
import { setPrefs, useI18n, usePrefs } from './prefs.ts';
import { tap } from './telegram.ts';

const swatch: Record<Theme, string> = {
  auto: 'linear-gradient(135deg,#ffffff 50%,#1a1d23 50%)',
  light: 'linear-gradient(135deg,#ffffff 50%,#2f7cf6 50%)',
  dark: 'linear-gradient(135deg,#1a1d23 50%,#4c94ff 50%)',
  emerald: 'linear-gradient(135deg,#e7f5ee 50%,#0f9d6b 50%)',
  gold: 'linear-gradient(135deg,#141a2b 50%,#d4af37 50%)',
};

/** Til va mavzuni bir bosishda almashtirish. */
export function LanguagePicker() {
  const { lang } = usePrefs();
  return <div className="grid grid-cols-2 gap-2">
    {LANG_IDS.map(id => <button type="button" key={id} aria-pressed={id === lang}
      onClick={() => { tap(); setPrefs({ lang: id }); }}
      className={`min-h-11 rounded-xl px-3 text-sm font-medium ${id === lang ? 'bg-accent text-on-accent' : 'bg-bg'}`}>{LANG_NAMES[id]}</button>)}
  </div>;
}
export function ThemePicker() {
  const { theme } = usePrefs();
  const { t } = useI18n();
  return <div className="grid grid-cols-2 gap-2">
    {THEME_IDS.map(id => <button type="button" key={id} aria-pressed={id === theme}
      onClick={() => { tap(); setPrefs({ theme: id }); }}
      className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm font-medium ${id === theme ? 'ring-2 ring-accent' : ''} bg-bg`}>
      <i className="size-5 shrink-0 rounded-full border border-hint/30" style={{ background: swatch[id] }} />{t(`theme.${id}`)}</button>)}
  </div>;
}
