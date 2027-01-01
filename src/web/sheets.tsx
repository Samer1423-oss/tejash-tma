import { useState } from 'react';
import * as L from '../shared/logic.ts';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Currency, type State, type TxType } from '../shared/types.ts';
import type { Mutate } from './store.ts';
import { success } from './telegram.ts';
import { Button, Field, Segmented, Sheet } from './ui.tsx';

export type SheetKind = TxType | 'recurring' | 'goal';
type Props = { kind: SheetKind; state: State; mutate: Mutate; onClose(): void };

const CurrencyPick = ({ value, onChange }: { value: Currency; onChange(c: Currency): void }) =>
  <Segmented value={value} onChange={onChange} options={[['UZS', 'so‘m'], ['USD', 'USD']]} />;
const AmountInput = ({ value, onChange }: { value: string; onChange(v: string): void }) =>
  <input autoFocus inputMode="decimal" placeholder="0" aria-label="Summa" value={value}
    onChange={e => onChange(e.target.value)} className="!min-h-16 text-center !text-3xl font-semibold" />;

export function EntrySheet(props: Props) {
  if (props.kind === 'saving') return <SavingForm {...props} />;
  if (props.kind === 'recurring') return <RecurringForm {...props} />;
  if (props.kind === 'goal') return <GoalForm {...props} />;
  return <TxForm {...props} />;
}

function TxForm({ kind, state, mutate, onClose }: Props) {
  const type = kind as 'income' | 'expense';
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(state.settings.currency);
  const [category, setCategory] = useState(categories[0]);
  const [tags, setTags] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(L.today());
  const [auto, setAuto] = useState(true);
  const minor = L.parseAmount(amount);
  const plan = type === 'income' && minor ? L.savingPlan(state, minor, currency, date) : null;

  const save = () => {
    const id = L.uid();   // qayta qo‘llanganda ham bir xil ID
    mutate(s => L.addTx(s, { id, type, amount: minor, currency, date, category,
      tags: tags.split(/[,\s#]+/).filter(Boolean).slice(0, 10), note: note.trim().slice(0, 200) }, auto));
    success(); onClose();
  };
  return <Sheet title={type === 'income' ? 'Yangi daromad' : 'Yangi chiqim'} onClose={onClose}>
    <AmountInput value={amount} onChange={setAmount} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <div className="flex flex-wrap gap-2">
      {categories.map(c => <button type="button" key={c} onClick={() => setCategory(c)} aria-pressed={c === category}
        className={`min-h-11 rounded-full px-4 text-sm ${c === category ? 'bg-accent text-on-accent' : 'bg-bg'}`}>{c}</button>)}
    </div>
    <input placeholder="Teglar (masalan: mijoz, uy)" value={tags} onChange={e => setTags(e.target.value)} />
    <input placeholder="Izoh" value={note} maxLength={200} onChange={e => setNote(e.target.value)} />
    <input type="date" aria-label="Sana" value={date} max={L.today()} onChange={e => setDate(e.target.value || L.today())} />
    {plan && plan.total > 0 && <label className="flex items-center gap-3 rounded-xl bg-saving/10 p-3 text-sm">
      <input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} className="!min-h-0 !w-5 size-5 accent-saving" />
      <span><b>{L.money(plan.total, currency)}</b> jamg‘armaga o‘tsin
        {plan.bonus > 0 && <span className="block text-hint">Yaxshi oy bonusi: {L.money(plan.bonus, currency)}</span>}</span>
    </label>}
    <Button className="w-full" disabled={!minor} onClick={save}>Saqlash</Button>
  </Sheet>;
}

function SavingForm({ state, mutate, onClose }: Props) {
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(state.settings.currency);
  const [goalId, setGoalId] = useState(state.goals[0]?.id ?? '');
  const goal = state.goals.find(g => g.id === goalId);
  const minor = L.parseAmount(amount);
  const available = goal ? L.convert(L.goalSaved(state, goal.id), goal.currency, currency, state.settings.rate) : 0;
  const tooMuch = direction === 'out' && minor > available;
  const save = () => {
    const id = L.uid();
    mutate(s => L.addTx(s, { id, type: 'saving', amount: direction === 'in' ? minor : -minor, currency, date: L.today(),
      category: direction === 'in' ? 'Qo‘lda' : 'Jamg‘armadan', tags: [], note: '', goalId }));
    success(); onClose();
  };
  return <Sheet title="Jamg‘arma" onClose={onClose}>
    <Segmented value={direction} onChange={setDirection} options={[['in', 'Tejashga o‘tkazish'], ['out', 'Yechib olish']]} />
    <AmountInput value={amount} onChange={setAmount} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <Field label="Maqsad"><select value={goalId} onChange={e => setGoalId(e.target.value)}>
      {state.goals.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
    {tooMuch && <p className="text-sm text-expense">Bu maqsadda {L.money(available, currency)} bor.</p>}
    <Button className="w-full" disabled={!minor || !goal || tooMuch} onClick={save}>Saqlash</Button>
  </Sheet>;
}

function RecurringForm({ state, mutate, onClose }: Props) {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(state.settings.currency);
  const [day, setDay] = useState('1');
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const [category, setCategory] = useState('Boshqa');
  const minor = L.parseAmount(amount), d = Number(day);
  const save = () => {
    const id = L.uid();
    mutate(s => ({ ...s, recurring: [...s.recurring.filter(r => r.id !== id),
      { id, type, title: title.trim(), amount: minor, currency, category, day: d }] }));
    success(); onClose();
  };
  return <Sheet title="Doimiy to‘lov yoki tushum" onClose={onClose}>
    <Segmented value={type} onChange={v => { setType(v); setCategory('Boshqa'); }} options={[['expense', 'To‘lov'], ['income', 'Tushum']]} />
    <input placeholder="Nomi (masalan: Ijara)" maxLength={60} value={title} onChange={e => setTitle(e.target.value)} />
    <AmountInput value={amount} onChange={setAmount} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <Field label="Kategoriya"><select value={category} onChange={e => setCategory(e.target.value)}>
      {categories.map(c => <option key={c}>{c}</option>)}</select></Field>
    <Field label="Har oyning nechanchi kuni (1–31)"><input inputMode="numeric" value={day} onChange={e => setDay(e.target.value)} /></Field>
    <Button className="w-full" disabled={!title.trim() || !minor || !Number.isInteger(d) || d < 1 || d > 31} onClick={save}>Saqlash</Button>
  </Sheet>;
}

function GoalForm({ state, mutate, onClose }: Props) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [currency, setCurrency] = useState<Currency>(state.settings.currency);
  const minor = L.parseAmount(target);
  const save = () => {
    const id = L.uid();
    mutate(s => ({ ...s, goals: [...s.goals.filter(g => g.id !== id), { id, name: name.trim(), target: minor, currency, emergency: false }] }));
    success(); onClose();
  };
  return <Sheet title="Yangi maqsad" onClose={onClose}>
    <input placeholder="Nomi (masalan: Noutbuk)" maxLength={60} value={name} onChange={e => setName(e.target.value)} />
    <AmountInput value={target} onChange={setTarget} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <Button className="w-full" disabled={!name.trim() || !minor} onClick={save}>Saqlash</Button>
  </Sheet>;
}
