import { monthLabel } from '../../shared/i18n.ts';
import * as L from '../../shared/logic.ts';
import type { State } from '../../shared/types.ts';
import { useI18n } from '../prefs.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { Card, Title } from '../ui.tsx';
import { History } from './History.tsx';

const LOCALES = { uz: 'uz', 'uz-cyrl': 'uz-Cyrl', ru: 'ru', en: 'en' } as const;

/** "Takrorlanuvchi To‘lovlar" moduli: oy kalendari (kutilayotgan kirim/chiqim) va ro‘yxat. */
export function Recurring({ state, mutate, open }: { state: State; mutate: Mutate; open(k: SheetKind): void }) {
  const { t, lang } = useI18n();
  const now = L.today(), month = L.monthOf(now), days = L.daysIn(month);
  const due = new Map<number, { income: boolean; expense: boolean }>();
  for (const r of L.schedule(state, month, now)) if (!r.done) {
    const d = Number(r.due.slice(8)), cur = due.get(d) ?? { income: false, expense: false };
    due.set(d, { ...cur, [r.type]: true });
  }
  const offset = (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7;   // dushanba birinchi
  let heads: string[];
  try { const f = new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'narrow', timeZone: 'UTC' }); heads = Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2024, 0, 1 + i)))); }
  catch { heads = ['1', '2', '3', '4', '5', '6', '7']; }
  const today = Number(now.slice(8));
  return <>
    <Card>
      <Title>{t('cal.title')} · {monthLabel(month, lang)}</Title>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-hint">{heads.map((h, i) => <span key={i}>{h}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1" role="grid">
        {Array.from({ length: offset }, (_, i) => <span key={`o${i}`} />)}
        {Array.from({ length: days }, (_, i) => i + 1).map(d => {
          const x = due.get(d);
          return <span key={d} role="gridcell" className={`relative flex aspect-square items-center justify-center rounded-lg text-xs ${d === today ? 'btn-primary font-semibold' : x ? 'bg-accent/15 font-semibold' : 'bg-bg text-hint'}`}>{d}
            <span className="absolute bottom-1 flex gap-0.5">{x?.income && <i className="size-1.5 rounded-full bg-income" />}{x?.expense && <i className="size-1.5 rounded-full bg-expense" />}</span></span>;
        })}
      </div>
    </Card>
    <History state={state} mutate={mutate} open={open} only="recurring" />
  </>;
}
