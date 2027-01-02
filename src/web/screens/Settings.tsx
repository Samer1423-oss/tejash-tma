import { useEffect, useState } from 'react';
import * as L from '../../shared/logic.ts';
import { unitSum } from '../../shared/i18n.ts';
import { exportFile } from '../../shared/export.ts';
import { stateSchema } from '../../shared/schema.ts';
import { DEFAULT_RUB_RATE, emptyState, type Settings as S, type State } from '../../shared/types.ts';
import { demoState } from '../demo.ts';
import { LanguagePicker, ThemePicker } from '../PrefsPicker.tsx';
import { useI18n } from '../prefs.ts';
import { api, serverMode, type Mutate } from '../store.ts';
import { confirmAction, tg } from '../telegram.ts';
import { Button, Card, Field, Segmented, Title } from '../ui.tsx';

function NumberField({ label, value, onSave, max = 1e12 }: { label: string; value: number; onSave(n: number): void; max?: number }) {
  return <Field label={label}><input key={value} inputMode="decimal" defaultValue={value} onBlur={e => {
    const n = Number(e.target.value.replace(/\s/g, '').replace(',', '.'));
    if (e.target.value.trim() && Number.isFinite(n) && n >= 0 && n <= max) onSave(n); else e.target.value = String(value);
  }} /></Field>;
}

export function Settings({ state, mutate }: { state: State; mutate: Mutate }) {
  const { t, lang } = useI18n();
  const [info, setInfo] = useState('');
  const [invite, setInvite] = useState<{ link: string; share: string; count: number } | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {   // shaxsiy taklif havolasi serverdan keladi (bot nomi va foydalanuvchi ID bo'yicha)
    if (!serverMode) return;
    void api('profile').then(r => r.ok ? r.json() : null).then(p => setInvite(p?.invite ?? null)).catch(() => {});
  }, []);
  const shareInvite = () => { if (!invite) return; if (tg?.openTelegramLink) tg.openTelegramLink(invite.share); else window.open(invite.share, '_blank'); };
  const copyInvite = () => { if (!invite) return; void navigator.clipboard?.writeText(invite.link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {}); };
  const s = state.settings;
  const auto = serverMode && s.autoRate !== false;
  const set = (patch: Partial<S>) => mutate(st => ({ ...st, settings: { ...st.settings, ...patch } }));

  async function download(format: 'csv' | 'json') {
    if (serverMode) {   // Telegram ichida fayl bot orqali chatga yuboriladi
      tg?.requestWriteAccess?.();
      const res = await api('export', 'POST', { format }).catch(() => null);
      setInfo(res?.ok ? t('set.sent') : t('set.notSent'));
      return;
    }
    const f = exportFile(state, format);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([f.body], { type: f.mime }));
    a.download = f.name; a.click(); URL.revokeObjectURL(a.href);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      const data = stateSchema.parse(JSON.parse(await file.text())) as State;
      if (await confirmAction(t('set.confirmRestore'))) { mutate(() => data); setInfo(t('set.restored')); }
    } catch { setInfo(t('set.badFile')); }
  }

  return <>
    <Card className="space-y-3">
      <Title>{t('set.language')}</Title>
      <LanguagePicker />
    </Card>
    <Card className="space-y-3">
      <Title>{t('set.theme')}</Title>
      <ThemePicker />
    </Card>
    {invite && <Card className="space-y-3">
      <Title>{t('inv.title')}</Title>
      <p className="text-sm text-hint">{t('inv.hint')}</p>
      <p className="rounded-2xl bg-bg p-3 text-sm break-all">{invite.link}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={shareInvite}>{t('inv.share')}</Button>
        <Button kind="soft" onClick={copyInvite}>{copied ? t('inv.copied') : t('inv.copy')}</Button>
      </div>
      {invite.count > 0 && <p className="text-sm">{t('inv.count', { n: invite.count })}</p>}
    </Card>}
    <Card className="space-y-3">
      <Title>{t('set.currency')}</Title>
      <Segmented value={s.currency} options={[['UZS', unitSum(lang)], ['USD', 'USD'], ['RUB', '₽ RUB']]} onChange={currency => {
        if (currency !== s.currency) set({ currency, manualBaseline: L.convert(s.manualBaseline, s.currency, currency, s.rate, s.rubRate) });
      }} />
      {serverMode && <label className="flex min-h-11 items-center justify-between">{t('set.autoRate')}
        <input type="checkbox" checked={auto} className="!w-6 !min-h-0 size-6 accent-saving" onChange={e => set({ autoRate: e.target.checked })} /></label>}
      {auto
        ? <p className="text-sm text-hint">{t('set.autoInfo', { usd: L.moneyShort(s.rate * 100, 'UZS'), rub: L.moneyShort(Math.round((s.rubRate ?? DEFAULT_RUB_RATE) * 100), 'UZS'), date: s.rateDate ?? '—' })}</p>
        : <>
          <NumberField label={t('set.rate')} value={s.rate} onSave={rate => rate > 0 && set({ rate })} />
          <NumberField label={t('set.rubRate')} value={s.rubRate ?? DEFAULT_RUB_RATE} onSave={rubRate => rubRate > 0 && set({ rubRate })} />
        </>}
    </Card>
    <Card className="space-y-3">
      <Title>{t('set.rules')}</Title>
      <NumberField label={t('set.percent')} value={s.percent} max={100} onSave={percent => set({ percent })} />
      <NumberField label={t('set.bonus')} value={s.bonusShare} max={100} onSave={bonusShare => set({ bonusShare })} />
      <p className="text-sm text-hint">{t('set.baseQ')}</p>
      <Segmented value={s.baselineMode} onChange={baselineMode => set({ baselineMode })}
        options={[['average', t('set.avg')], ['minimal', t('set.min')], ['manual', t('set.manual')]]} />
      {s.baselineMode === 'manual' && <NumberField label={t('set.norm', { c: s.currency })} value={s.manualBaseline / 100}
        onSave={n => set({ manualBaseline: Math.round(n * 100) })} />}
    </Card>
    <Card className="space-y-2">
      <Title>{t('set.remind')}</Title>
      {([['remindIncome', t('set.rIncome')], ['remindBills', t('set.rBills')], ['remindMonth', t('set.rMonth')]] as const).map(([key, label]) =>
        <label key={key} className="flex min-h-11 items-center justify-between">{label}
          <input type="checkbox" checked={s[key]} className="!w-6 !min-h-0 size-6 accent-saving"
            onChange={e => { set({ [key]: e.target.checked }); if (e.target.checked && serverMode) tg?.requestWriteAccess?.(); }} /></label>)}
    </Card>
    {!serverMode && <Card className="space-y-2">
      <Title>{t('set.data')}</Title>
      <div className="grid grid-cols-2 gap-2">
        <Button kind="soft" onClick={() => download('csv')}>{t('set.csv')}</Button>
        <Button kind="soft" onClick={() => download('json')}>{t('set.json')}</Button>
      </div>
      {!serverMode && <Field label={t('set.restore')}><input type="file" accept="application/json,.json" className="py-3 !text-sm"
        onChange={e => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></Field>}
      {!serverMode && <Button kind="soft" className="w-full" onClick={() => mutate(() => demoState())}>{t('set.demo')}</Button>}
      <Button kind="soft" className="w-full !text-expense" onClick={async () => {
        if (await confirmAction(t('set.confirmWipe'))) mutate(() => emptyState());
      }}>{t('set.wipe')}</Button>
      {info && <p role="status" className="text-sm">{info}</p>}
    </Card>}
  </>;
}
