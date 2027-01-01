import { useState } from 'react';
import * as L from '../../shared/logic.ts';
import { exportFile } from '../../shared/export.ts';
import { stateSchema } from '../../shared/schema.ts';
import { emptyState, type Settings as S, type State } from '../../shared/types.ts';
import { demoState } from '../demo.ts';
import { api, type Mutate } from '../store.ts';
import { confirmAction, inTelegram, tg } from '../telegram.ts';
import { Button, Card, Field, Segmented, Title } from '../ui.tsx';

function NumberField({ label, value, onSave, max = 1e12 }: { label: string; value: number; onSave(n: number): void; max?: number }) {
  return <Field label={label}><input key={value} inputMode="decimal" defaultValue={value} onBlur={e => {
    const n = Number(e.target.value.replace(/\s/g, '').replace(',', '.'));
    if (e.target.value.trim() && Number.isFinite(n) && n >= 0 && n <= max) onSave(n); else e.target.value = String(value);
  }} /></Field>;
}

export function Settings({ state, mutate }: { state: State; mutate: Mutate }) {
  const [info, setInfo] = useState('');
  const s = state.settings;
  const set = (patch: Partial<S>) => mutate(st => ({ ...st, settings: { ...st.settings, ...patch } }));

  async function download(format: 'csv' | 'json') {
    if (inTelegram) {   // Telegram ichida fayl bot orqali chatga yuboriladi
      tg?.requestWriteAccess?.();
      const res = await api('export', 'POST', { format }).catch(() => null);
      setInfo(res?.ok ? 'Fayl bot chatiga yuborildi.' : 'Yuborilmadi. Botga /start bosib, qayta urinib ko‘ring.');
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
      if (await confirmAction('Hozirgi ma’lumotlar fayldagisi bilan almashtirilsinmi?')) { mutate(() => data); setInfo('Tiklandi.'); }
    } catch { setInfo('Fayl mos kelmadi.'); }
  }

  return <>
    <Card className="space-y-3">
      <Title>Valyuta</Title>
      <Segmented value={s.currency} options={[['UZS', 'so‘m'], ['USD', 'USD']]} onChange={currency => {
        if (currency !== s.currency) set({ currency, manualBaseline: L.convert(s.manualBaseline, s.currency, currency, s.rate) });
      }} />
      <NumberField label="1 USD necha so‘m (yangi yozuvlar uchun)" value={s.rate} onSave={rate => rate > 0 && set({ rate })} />
    </Card>
    <Card className="space-y-3">
      <Title>Tejash qoidalari</Title>
      <NumberField label="Har kirimdan, %" value={s.percent} max={100} onSave={percent => set({ percent })} />
      <NumberField label="Bazadan ortiq qismdan (yaxshi oy), %" value={s.bonusShare} max={100} onSave={bonusShare => set({ bonusShare })} />
      <p className="text-sm text-hint">Bazaviy oy qanday hisoblansin?</p>
      <Segmented value={s.baselineMode} onChange={baselineMode => set({ baselineMode })}
        options={[['average', 'O‘rtacha'], ['minimal', 'Minimal'], ['manual', 'Qo‘lda']]} />
      {s.baselineMode === 'manual' && <NumberField label={`Me’yor (${s.currency})`} value={s.manualBaseline / 100}
        onSave={n => set({ manualBaseline: Math.round(n * 100) })} />}
    </Card>
    <Card className="space-y-2">
      <Title>Eslatmalar (bot orqali, 19:00)</Title>
      {([['remindIncome', 'Kirimni yozish'], ['remindBills', 'Majburiy to‘lovlar'], ['remindMonth', 'Oy yakuni']] as const).map(([key, label]) =>
        <label key={key} className="flex min-h-11 items-center justify-between">{label}
          <input type="checkbox" checked={s[key]} className="!w-6 !min-h-0 size-6 accent-saving"
            onChange={e => { set({ [key]: e.target.checked }); if (e.target.checked && inTelegram) tg?.requestWriteAccess?.(); }} /></label>)}
    </Card>
    <Card className="space-y-2">
      <Title>Ma’lumotlar</Title>
      <div className="grid grid-cols-2 gap-2">
        <Button kind="soft" onClick={() => download('csv')}>CSV eksport</Button>
        <Button kind="soft" onClick={() => download('json')}>JSON eksport</Button>
      </div>
      <Field label="JSON nusxadan tiklash"><input type="file" accept="application/json,.json" className="py-3 !text-sm"
        onChange={e => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></Field>
      {!inTelegram && <Button kind="soft" className="w-full" onClick={() => mutate(() => demoState())}>Namuna ma’lumot yuklash</Button>}
      <Button kind="soft" className="w-full !text-expense" onClick={async () => {
        if (await confirmAction('Barcha ma’lumotlar o‘chirilsinmi? Buni qaytarib bo‘lmaydi.')) mutate(() => emptyState());
      }}>Hammasini o‘chirish</Button>
      {info && <p role="status" className="text-sm">{info}</p>}
    </Card>
  </>;
}
