import { useState } from 'react';
import { type Key } from '../shared/i18n.ts';
import * as L from '../shared/logic.ts';
import { LanguagePicker, ThemePicker } from './PrefsPicker.tsx';
import { useI18n } from './prefs.ts';
import { api } from './store.ts';
import { success, tg } from './telegram.ts';
import { Button, Card, Progress, Title } from './ui.tsx';

export interface Invite { link: string; share: string; count: number; goal: number }
export interface GateInfo { price: number; card: string; holder: string; bot: string | null; invite?: Invite | null }
const ERRORS = ['invalid', 'expired', 'used', 'revoked', 'locked'];

/** Ruxsat yo‘q foydalanuvchiga: to‘lov yo‘riqnomasi va kod kiritish. */
export function Gate({ gate, onGranted, embedded = false }: { gate: GateInfo; onGranted(): void; embedded?: boolean }) {
  const { t, lang } = useI18n();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function submit() {
    setBusy(true); setError('');
    try {
      const res = await api('redeem', 'POST', { code });
      if (res.ok) { success(); onGranted(); return; }
      const e = (await res.json().catch(() => ({}))).error as string | undefined;
      setError(t(`gate.err.${e && ERRORS.includes(e) ? e : 'invalid'}` as Key));
    } catch { setError(t('gate.err.net')); }
    finally { setBusy(false); }
  }
  const openBot = () => {
    if (!gate.bot) return;
    const url = `https://t.me/${gate.bot}`;
    if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
  };
  const copy = () => {
    void navigator.clipboard?.writeText(gate.card.replace(/\s/g, '')).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {});
  };

  const Wrap = embedded ? 'div' : 'main';
  return <Wrap className={embedded ? 'space-y-3' : 'screen mx-auto max-w-md space-y-3 p-3 pb-10'}>
    <Card>
      {embedded ? <p className="text-lg font-semibold">{t('gate.title')}</p> : <h1 className="text-3xl font-semibold">{t('gate.title')}</h1>}
      <p className="mt-1 text-sm text-hint">{t('gate.intro')}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <div><dt className="text-hint">{t('gate.price')}</dt><dd className="hero-num text-4xl">{L.money(gate.price * 100, 'UZS', lang)}</dd></div>
        <div><dt className="text-hint">{t('gate.card')}</dt>
          <dd className="flex items-center justify-between gap-2"><span className="text-lg font-semibold tracking-wide">{gate.card}</span>
            <Button kind="soft" onClick={copy}>{copied ? t('gate.copied') : t('gate.copy')}</Button></dd></div>
        {gate.holder && <div><dt className="text-hint">{t('gate.holder')}</dt><dd className="font-medium">{gate.holder}</dd></div>}
      </dl>
      <ol className="mt-4 space-y-1 text-sm">
        <li>{t('gate.step1', { price: L.money(gate.price * 100, 'UZS', lang) })}</li>
        <li>{t('gate.step2')}</li>
        <li>{t('gate.step3')}</li>
      </ol>
      {gate.bot && <Button className="mt-3 w-full" onClick={openBot}>{t('gate.openBot')}</Button>}
    </Card>
    {gate.invite && gate.invite.goal > 0 && <Card className="space-y-3">
      <Title>{t('inv.title')}</Title>
      <p className="text-sm">{t('inv.promo', { goal: gate.invite.goal })}</p>
      <Progress value={gate.invite.count / gate.invite.goal} />
      <p className="text-sm text-hint">{t('inv.progress', { n: gate.invite.count, goal: gate.invite.goal })}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => { const u = gate.invite!.share; if (tg?.openTelegramLink) tg.openTelegramLink(u); else window.open(u, '_blank'); }}>{t('inv.share')}</Button>
        <Button kind="soft" onClick={() => { void navigator.clipboard?.writeText(gate.invite!.link).catch(() => {}); }}>{t('inv.copy')}</Button>
      </div>
    </Card>}
    <Card className="space-y-3">
      <Title>{t('gate.enter')}</Title>
      <input value={code} placeholder={t('gate.codePh')} autoCapitalize="characters" autoComplete="off" maxLength={16}
        onChange={e => setCode(e.target.value.toUpperCase())} className="text-center !text-2xl font-semibold tracking-widest" />
      {error && <p role="alert" className="text-sm text-expense">{error}</p>}
      <Button className="w-full" disabled={busy || code.trim().length < 6} onClick={() => void submit()}>{t('gate.enter')}</Button>
    </Card>
    <Card className="space-y-3"><LanguagePicker /><ThemePicker /></Card>
  </Wrap>;
}
