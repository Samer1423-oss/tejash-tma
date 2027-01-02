import { useState } from 'react';
import * as L from '../../shared/logic.ts';
import { catLabel } from '../../shared/i18n.ts';
import type { State } from '../../shared/types.ts';
import { useI18n } from '../prefs.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { confirmAction, success } from '../telegram.ts';
import { Button, Card, Empty, Segmented, Title } from '../ui.tsx';

const color = { income: 'text-income', expense: '', saving: 'text-saving' };

export function History({ state, mutate, open, only }: { state: State; mutate: Mutate; open(k: SheetKind): void; only?: 'list' | 'recurring' }) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<'list' | 'recurring'>(only ?? 'list');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(50);
  const now = L.today(), month = L.monthOf(now);
  const q = query.trim().toLowerCase();
  const list = state.txs.filter(x => !q || [x.category, catLabel(lang, x.category), x.note, ...x.tags].join(' ').toLowerCase().includes(q))
    .slice().reverse().sort((a, b) => b.date.localeCompare(a.date));

  return <>
    {!only && <Segmented value={tab} onChange={setTab} options={[['list', t('hist.list')], ['recurring', t('hist.recurring')]]} />}
    {tab === 'list' ? <>
      <input placeholder={t('hist.search')} value={query} onChange={e => setQuery(e.target.value)} />
      <Card>
        {!list.length && <Empty>{t('hist.none')}</Empty>}
        {list.slice(0, limit).map(x => <div key={x.id} className="flex items-center gap-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{catLabel(lang, x.category)}{x.tags.map(g => <span key={g} className="ml-1.5 text-xs text-hint">#{g}</span>)}</p>
            <p className="truncate text-xs text-hint">{x.date}{x.note && ` · ${x.note}`}</p>
          </div>
          <p className={`font-semibold whitespace-nowrap ${color[x.type]}`}>
            {x.type === 'income' ? '+' : x.type === 'expense' ? '−' : ''}{L.money(x.amount, x.currency, lang)}</p>
          <button type="button" aria-label={t('delete')} className="size-10 text-xl text-hint" onClick={async () => {
            if (await confirmAction(t('hist.confirmDelete'))) mutate(s => L.removeTx(s, x.id));
          }}>×</button>
        </div>)}
        {list.length > limit && <Button kind="soft" className="mt-2 w-full" onClick={() => setLimit(limit + 50)}>{t('hist.more')}</Button>}
      </Card>
    </> : <>
      <Card><Title>{t('hist.thisMonth')}</Title>
        {!state.recurring.length && <Empty>{t('hist.recEmpty')}</Empty>}
        {L.schedule(state, month, now).map(r => <div key={r.id} className="flex items-center gap-2 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{r.title}</p>
            <p className={`text-xs ${!r.done && r.inDays < 0 ? 'text-expense' : 'text-hint'}`}>
              {r.type === 'income' ? t('rec.income') : t('rec.bill')} · {L.money(r.amount, r.currency, lang)} · {t('rec.day', { d: r.due.slice(8) })}</p>
          </div>
          {r.done ? <span className="text-sm text-saving">{t('rec.done')}</span> :
            <Button kind="soft" onClick={() => { mutate(s => L.confirmRecurring(s, r, month, now)); success(); }}>
              {r.type === 'income' ? t('rec.came') : t('rec.paid')}</Button>}
          <button type="button" aria-label={t('delete')} className="size-10 text-xl text-hint" onClick={async () => {
            if (await confirmAction(t('rec.confirmRemove', { t: r.title }))) mutate(s => ({ ...s, recurring: s.recurring.filter(x => x.id !== r.id) }));
          }}>×</button>
        </div>)}
        <p className="mt-2 text-xs text-hint">{t('hist.recHint')}</p>
      </Card>
      <Button className="w-full" onClick={() => open('recurring')}>{t('hist.add')}</Button>
    </>}
  </>;
}
