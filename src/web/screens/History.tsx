import { useState } from 'react';
import * as L from '../../shared/logic.ts';
import type { State } from '../../shared/types.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { confirmAction, success } from '../telegram.ts';
import { Button, Card, Empty, Segmented, Title } from '../ui.tsx';

const color = { income: 'text-income', expense: '', saving: 'text-saving' };

export function History({ state, mutate, open }: { state: State; mutate: Mutate; open(k: SheetKind): void }) {
  const [tab, setTab] = useState<'list' | 'recurring'>('list');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(50);
  const now = L.today(), month = L.monthOf(now);
  const q = query.trim().toLowerCase();
  const list = state.txs.filter(t => !q || [t.category, t.note, ...t.tags].join(' ').toLowerCase().includes(q))
    .slice().reverse().sort((a, b) => b.date.localeCompare(a.date));

  return <>
    <Segmented value={tab} onChange={setTab} options={[['list', 'Yozuvlar'], ['recurring', 'Doimiy']]} />
    {tab === 'list' ? <>
      <input placeholder="Kategoriya, teg yoki izoh bo‘yicha qidirish" value={query} onChange={e => setQuery(e.target.value)} />
      <Card>
        {!list.length && <Empty>Hozircha yozuv yo‘q.</Empty>}
        {list.slice(0, limit).map(t => <div key={t.id} className="flex items-center gap-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{t.category}{t.tags.map(x => <span key={x} className="ml-1.5 text-xs text-hint">#{x}</span>)}</p>
            <p className="truncate text-xs text-hint">{t.date}{t.note && ` · ${t.note}`}</p>
          </div>
          <p className={`font-semibold whitespace-nowrap ${color[t.type]}`}>
            {t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}{L.money(t.amount, t.currency)}</p>
          <button type="button" aria-label="O‘chirish" className="size-10 text-xl text-hint" onClick={async () => {
            if (await confirmAction('Yozuv o‘chirilsinmi? Unga bog‘liq avto-tejash ham o‘chadi.')) mutate(s => L.removeTx(s, t.id));
          }}>×</button>
        </div>)}
        {list.length > limit && <Button kind="soft" className="mt-2 w-full" onClick={() => setLimit(limit + 50)}>Yana ko‘rsatish</Button>}
      </Card>
    </> : <>
      <Card><Title>Shu oy</Title>
        {!state.recurring.length && <Empty>Ijara, aloqa yoki kutilayotgan tushumni qo‘shing.</Empty>}
        {L.schedule(state, month, now).map(r => <div key={r.id} className="flex items-center gap-2 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{r.title}</p>
            <p className={`text-xs ${!r.done && r.inDays < 0 ? 'text-expense' : 'text-hint'}`}>
              {r.type === 'income' ? 'Tushum' : 'To‘lov'} · {L.money(r.amount, r.currency)} · {r.due.slice(8)}-kun</p>
          </div>
          {r.done ? <span className="text-sm text-saving">✓ Bajarildi</span> :
            <Button kind="soft" onClick={() => { mutate(s => L.confirmRecurring(s, r, month, now)); success(); }}>
              {r.type === 'income' ? 'Keldi' : 'To‘landi'}</Button>}
          <button type="button" aria-label="O‘chirish" className="size-10 text-xl text-hint" onClick={async () => {
            if (await confirmAction(`“${r.title}” ro‘yxatdan o‘chirilsinmi?`)) mutate(s => ({ ...s, recurring: s.recurring.filter(x => x.id !== r.id) }));
          }}>×</button>
        </div>)}
        <p className="mt-2 text-xs text-hint">“Keldi” bosilganda tejash qoidalari avtomatik qo‘llanadi.</p>
      </Card>
      <Button className="w-full" onClick={() => open('recurring')}>+ Qo‘shish</Button>
    </>}
  </>;
}
