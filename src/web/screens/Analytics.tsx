import { useState } from 'react';
import * as L from '../../shared/logic.ts';
import type { State } from '../../shared/types.ts';
import { Card, Empty, Title } from '../ui.tsx';
import { monthLabel } from './Dashboard.tsx';

const series = [['income', 'Daromad', 'bg-income'], ['expense', 'Chiqim', 'bg-expense'], ['saved', 'Tejash', 'bg-saving']] as const;

export function Analytics({ state }: { state: State }) {
  const current = L.monthOf(L.today());
  const months = [-5, -4, -3, -2, -1, 0].map(i => L.shiftMonth(current, i));
  const data = months.map(m => ({ m, ...L.monthStats(state, m) }));
  const max = Math.max(1, ...data.flatMap(d => [d.income, d.expense, d.saved]));
  const [selected, setSelected] = useState(current);
  const stats = L.monthStats(state, selected);
  const cur = state.settings.currency;

  const totals = new Map<string, number>();
  for (const t of state.txs) if (t.type === 'expense' && L.monthOf(t.date) === selected)
    totals.set(t.category, (totals.get(t.category) ?? 0) + L.convert(t.amount, t.currency, cur, t.rate));
  const categories = [...totals].sort((a, b) => b[1] - a[1]);

  return <>
    <Card>
      <Title>6 oylik dinamika</Title>
      <div className="flex h-44 items-end gap-2">
        {data.map(d => <button type="button" key={d.m} onClick={() => setSelected(d.m)} aria-label={monthLabel(d.m)}
          className={`flex h-full flex-1 flex-col justify-end rounded-lg px-0.5 pb-1 ${d.m === selected ? 'bg-bg' : ''}`}>
          <div className="flex flex-1 items-end justify-center gap-0.5">
            {series.map(([key, , bg]) => <i key={key} className={`w-1/4 rounded-t transition-all duration-500 ${bg}`}
              style={{ height: `${Math.max(0, d[key] / max) * 100}%` }} />)}
          </div>
          <span className="mt-1 text-[11px] text-hint">{monthLabel(d.m).slice(0, 3)}</span>
        </button>)}
      </div>
      <div className="mt-3 space-y-1 text-sm">
        <p className="text-hint">{monthLabel(selected)}</p>
        {series.map(([key, label, bg]) => <p key={key} className="flex items-center gap-2">
          <i className={`size-2.5 rounded-full ${bg}`} />{label}<b className="ml-auto">{L.money(stats[key], cur)}</b></p>)}
      </div>
    </Card>
    <Card>
      <Title>Chiqim kategoriyalari</Title>
      {!categories.length && <Empty>Bu oyda chiqim yozilmagan.</Empty>}
      {categories.map(([name, value]) => <div key={name} className="mb-3">
        <p className="mb-1 flex justify-between text-sm"><span>{name}</span><span>{L.money(value, cur)} · {Math.round((value / stats.expense) * 100)}%</span></p>
        <div className="h-2 rounded-full bg-bg"><div className="h-full rounded-full bg-expense" style={{ width: `${(value / categories[0][1]) * 100}%` }} /></div>
      </div>)}
    </Card>
  </>;
}
