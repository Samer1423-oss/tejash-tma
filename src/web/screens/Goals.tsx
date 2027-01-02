import * as L from '../../shared/logic.ts';
import { goalName } from '../../shared/i18n.ts';
import type { State } from '../../shared/types.ts';
import { useI18n } from '../prefs.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { confirmAction } from '../telegram.ts';
import { Button, Card, Field, Progress } from '../ui.tsx';

export function Goals({ state, mutate, open }: { state: State; mutate: Mutate; open(k: SheetKind): void }) {
  const { t, lang } = useI18n();
  return <>
    {state.goals.map(g => {
      const saved = L.goalSaved(state, g.id);
      const name = goalName(lang, g);
      return <Card key={g.id}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">{name}</h2>
          <span className="text-sm text-hint">{Math.round((saved / Math.max(1, g.target)) * 100)}%</span>
        </div>
        <Progress value={saved / Math.max(1, g.target)} />
        <p className="mt-2 text-sm">{L.money(saved, g.currency, lang)} <span className="text-hint">/ {L.money(g.target, g.currency, lang)}</span></p>
        {g.emergency ? <div className="mt-3"><Field label={t('goal.cushionSize')}>
          <input key={g.target} inputMode="decimal" defaultValue={g.target / 100} onBlur={e => {
            const target = L.parseAmount(e.target.value);
            if (target && target !== g.target) mutate(s => ({ ...s, goals: s.goals.map(x => x.id === g.id ? { ...x, target } : x) }));
          }} /></Field></div>
          : <button type="button" className="mt-2 min-h-10 text-sm text-hint underline" onClick={async () => {
            if (saved > 0) { await confirmAction(t('goal.withdrawFirst')); return; }
            if (await confirmAction(t('goal.confirmDelete', { n: name }))) mutate(s => ({ ...s, goals: s.goals.filter(x => x.id !== g.id) }));
          }}>{t('delete')}</button>}
      </Card>;
    })}
    <Button className="w-full" onClick={() => open('goal')}>{t('goal.new')}</Button>
    <Button kind="soft" className="w-full !bg-card" onClick={() => open('saving')}>{t('goal.transfer')}</Button>
  </>;
}
