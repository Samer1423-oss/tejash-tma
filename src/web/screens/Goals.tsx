import * as L from '../../shared/logic.ts';
import type { State } from '../../shared/types.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { confirmAction } from '../telegram.ts';
import { Button, Card, Field, Progress } from '../ui.tsx';

export function Goals({ state, mutate, open }: { state: State; mutate: Mutate; open(k: SheetKind): void }) {
  return <>
    {state.goals.map(g => {
      const saved = L.goalSaved(state, g.id);
      return <Card key={g.id}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">{g.name}</h2>
          <span className="text-sm text-hint">{Math.round((saved / Math.max(1, g.target)) * 100)}%</span>
        </div>
        <Progress value={saved / Math.max(1, g.target)} />
        <p className="mt-2 text-sm">{L.money(saved, g.currency)} <span className="text-hint">/ {L.money(g.target, g.currency)}</span></p>
        {g.emergency ? <div className="mt-3"><Field label="Yostiqcha hajmi (o‘zgartirish uchun yozing)">
          <input key={g.target} inputMode="decimal" defaultValue={g.target / 100} onBlur={e => {
            const target = L.parseAmount(e.target.value);
            if (target && target !== g.target) mutate(s => ({ ...s, goals: s.goals.map(x => x.id === g.id ? { ...x, target } : x) }));
          }} /></Field></div>
          : <button type="button" className="mt-2 min-h-10 text-sm text-hint underline" onClick={async () => {
            if (saved > 0) { await confirmAction('Avval jamg‘armadagi pulni yechib oling.'); return; }
            if (await confirmAction(`“${g.name}” o‘chirilsinmi?`)) mutate(s => ({ ...s, goals: s.goals.filter(x => x.id !== g.id) }));
          }}>O‘chirish</button>}
      </Card>;
    })}
    <Button className="w-full" onClick={() => open('goal')}>+ Yangi maqsad</Button>
    <Button kind="soft" className="w-full !bg-card" onClick={() => open('saving')}>Pul o‘tkazish yoki yechish</Button>
  </>;
}
