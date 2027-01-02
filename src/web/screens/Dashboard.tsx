import * as L from '../../shared/logic.ts';
import { monthLabel } from '../../shared/i18n.ts';
import type { State } from '../../shared/types.ts';
import { useI18n } from '../prefs.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { success } from '../telegram.ts';
import { Button, Card, Empty, Progress, Title } from '../ui.tsx';

type Props = { state: State; mutate: Mutate; open(k: SheetKind): void };

export function Dashboard({ state, mutate, open }: Props) {
  const { t, lang } = useI18n();
  const now = L.today(), month = L.monthOf(now), cur = state.settings.currency;
  const stats = L.monthStats(state, month);
  const norm = L.baseline(state, month);
  const ratio = norm ? stats.income / norm : 0;
  const notes = L.reminders(state, now, lang);
  const prev = L.shiftMonth(month, -1);
  const day = Number(now.slice(8));
  const sweepMonth = day <= 7 && L.leftoverFor(state, prev) > 0 ? prev
    : day >= L.daysIn(month) - 2 && L.leftoverFor(state, month) > 0 ? month : null;
  const cushion = state.goals.find(g => g.emergency);
  const m = (v: number, c = cur) => L.money(v, c, lang);

  const message = norm === null ? null
    : ratio >= 1 ? t('msg.good')
    : day < 20 ? t('msg.mid')
    : t('msg.low');

  return <>
    <Card>
      <p className="text-sm text-hint">{monthLabel(month, lang)} · {t('dash.balance')}</p>
      <p className="mt-1 text-[34px] leading-tight font-bold">{m(stats.free)}</p>
      <p className="text-sm text-hint">{t('dash.wallet', { v: m(L.walletBalance(state)) })}</p>
      <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
        {([['dash.income', stats.income, 'bg-income'], ['dash.expense', stats.expense, 'bg-expense'], ['dash.saving', stats.saved, 'bg-saving']] as const).map(([label, v, dot]) =>
          <div key={label} className="rounded-xl bg-bg p-2.5">
            <p className="flex items-center gap-1.5 text-xs text-hint"><i className={`size-2 rounded-full ${dot}`} />{t(label)}</p>
            <p className="mt-1 font-semibold break-words">{L.moneyShort(v, cur)}</p>
          </div>)}
      </div>
      <p className="mt-3 text-sm">{t('dash.rate')} <b>{stats.savingRate}%</b></p>
    </Card>

    <div className="grid grid-cols-2 gap-2">
      <Button onClick={() => open('income')}>{t('btn.income')}</Button>
      <Button onClick={() => open('expense')} className="!bg-card !text-text">{t('btn.expense')}</Button>
      <Button onClick={() => open('saving')} className="col-span-2 !bg-saving/15 !text-text">{t('btn.toSaving')}</Button>
    </div>

    <Card>
      <Title>{t('dash.baseTitle')}</Title>
      {norm === null ? <Empty>{t('dash.baseEmpty')}</Empty> : <>
        <Progress value={ratio} />
        <p className="mt-2 text-sm"><b>{Math.round(ratio * 100)}%</b> · {t('dash.norm', { v: m(norm) })}</p>
        <p className="mt-1 text-sm text-hint">{message}</p>
      </>}
    </Card>

    {sweepMonth && <Card>
      <Title>{t('dash.leftoverOf', { m: monthLabel(sweepMonth, lang) })}</Title>
      <p className="mb-3 text-sm">{t('dash.leftoverFree', { v: m(L.leftoverFor(state, sweepMonth)) })}</p>
      <Button className="w-full" onClick={() => { mutate(s => L.sweepLeftover(s, sweepMonth, now)); success(); }}>{t('dash.sweep')}</Button>
    </Card>}

    {cushion && <Card>
      <Title>{cushion.emergency && cushion.name === 'Moliyaviy yostiqcha' ? t('goal.cushion') : cushion.name}</Title>
      <Progress value={L.goalSaved(state, cushion.id) / cushion.target} />
      <p className="mt-2 text-sm text-hint">{m(L.goalSaved(state, cushion.id), cushion.currency)} / {m(cushion.target, cushion.currency)}</p>
    </Card>}

    {notes.length > 0 && <Card><Title>{t('dash.notes')}</Title>
      <ul className="space-y-2 text-sm">{notes.map(n => <li key={n}>{n}</li>)}</ul></Card>}
  </>;
}
