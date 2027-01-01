import * as L from '../../shared/logic.ts';
import type { State } from '../../shared/types.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { success } from '../telegram.ts';
import { Button, Card, Empty, Progress, Title } from '../ui.tsx';

type Props = { state: State; mutate: Mutate; open(k: SheetKind): void };
const monthName = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
export const monthLabel = (m: string) => `${monthName[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;

export function Dashboard({ state, mutate, open }: Props) {
  const now = L.today(), month = L.monthOf(now), cur = state.settings.currency;
  const stats = L.monthStats(state, month);
  const norm = L.baseline(state, month);
  const ratio = norm ? stats.income / norm : 0;
  const notes = L.reminders(state, now);
  const prev = L.shiftMonth(month, -1);
  const day = Number(now.slice(8));
  const sweepMonth = day <= 7 && L.leftoverFor(state, prev) > 0 ? prev
    : day >= L.daysIn(month) - 2 && L.leftoverFor(state, month) > 0 ? month : null;
  const cushion = state.goals.find(g => g.emergency);

  const message = norm === null ? null
    : ratio >= 1 ? 'Yaxshi oy! Ortig‘ining bir qismi zaxiraga borsa, sust oylar yengil o‘tadi.'
    : day < 20 ? 'Oy hali davom etyapti. Tushum bir tekis kelmasligi tabiiy.'
    : 'Bu oy sustroq. Bu normal holat: yostiqcha aynan shunday paytlar uchun.';

  return <>
    <Card>
      <p className="text-sm text-hint">{monthLabel(month)} · sof qoldiq</p>
      <p className="mt-1 text-[34px] leading-tight font-bold">{L.money(stats.free, cur)}</p>
      <p className="text-sm text-hint">Hamyonda jami: {L.money(L.walletBalance(state), cur)}</p>
      <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
        {([['Daromad', stats.income, 'bg-income'], ['Chiqim', stats.expense, 'bg-expense'], ['Tejash', stats.saved, 'bg-saving']] as const).map(([label, v, dot]) =>
          <div key={label} className="rounded-xl bg-bg p-2.5">
            <p className="flex items-center gap-1.5 text-xs text-hint"><i className={`size-2 rounded-full ${dot}`} />{label}</p>
            <p className="mt-1 font-semibold break-words">{L.money(v, cur).replace(' so‘m', '')}</p>
          </div>)}
      </div>
      <p className="mt-3 text-sm">Tejash ko‘rsatkichi: <b>{stats.savingRate}%</b></p>
    </Card>

    <div className="grid grid-cols-2 gap-2">
      <Button onClick={() => open('income')}>+ Daromad</Button>
      <Button onClick={() => open('expense')} className="!bg-card !text-text">− Chiqim</Button>
      <Button onClick={() => open('saving')} className="col-span-2 !bg-saving/15 !text-text">Tejashga o‘tkazish</Button>
    </div>

    <Card>
      <Title>Bazaviy oy bilan solishtirish</Title>
      {norm === null ? <Empty>Birinchi to‘liq oydan keyin me’yor paydo bo‘ladi. Hozir sozlamalardan qo‘lda kiritish ham mumkin.</Empty> : <>
        <Progress value={ratio} />
        <p className="mt-2 text-sm"><b>{Math.round(ratio * 100)}%</b> · me’yor {L.money(norm, cur)}</p>
        <p className="mt-1 text-sm text-hint">{message}</p>
      </>}
    </Card>

    {sweepMonth && <Card>
      <Title>{monthLabel(sweepMonth)} qoldig‘i</Title>
      <p className="mb-3 text-sm">{L.money(L.leftoverFor(state, sweepMonth), cur)} erkin turibdi.</p>
      <Button className="w-full" onClick={() => { mutate(s => L.sweepLeftover(s, sweepMonth, now)); success(); }}>Jamg‘armaga o‘tkazish</Button>
    </Card>}

    {cushion && <Card>
      <Title>{cushion.name}</Title>
      <Progress value={L.goalSaved(state, cushion.id) / cushion.target} />
      <p className="mt-2 text-sm text-hint">{L.money(L.goalSaved(state, cushion.id), cushion.currency)} / {L.money(cushion.target, cushion.currency)}</p>
    </Card>}

    {notes.length > 0 && <Card><Title>Eslatmalar</Title>
      <ul className="space-y-2 text-sm">{notes.map(n => <li key={n}>{n}</li>)}</ul></Card>}
  </>;
}
