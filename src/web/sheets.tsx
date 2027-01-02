import { useState } from 'react';
import * as L from '../shared/logic.ts';
import { catLabel, goalName, unitSum } from '../shared/i18n.ts';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Currency, type State, type TxType } from '../shared/types.ts';
import { useI18n } from './prefs.ts';
import type { Mutate } from './store.ts';
import { success } from './telegram.ts';
import { Button, Field, Segmented, Sheet } from './ui.tsx';

export type SheetKind = TxType | 'recurring' | 'goal';
type Props = { kind: SheetKind; state: State; mutate: Mutate; onClose(): void };

const CurrencyPick = ({ value, onChange }: { value: Currency; onChange(c: Currency): void }) => {
  const { lang } = useI18n();
  return <Segmented value={value} onChange={onChange} options={[['UZS', unitSum(lang)], ['USD', 'USD'], ['RUB', '₽ RUB']]} />;
};
/** Yozilayotganda minglarni ajratadi: 1000000 → 1 000 000 (o'nli qism saqlanadi, parseAmount bo'shliqlarni tashlaydi). */
const groupAmount = (raw: string) => {
  const clean = raw.replace(/[^\d.,]/g, '').replace(',', '.');
  const [int = '', ...rest] = clean.split('.');
  const grouped = int.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return rest.length ? `${grouped}.${rest.join('').slice(0, 2)}` : grouped;
};
const AmountInput = ({ value, onChange }: { value: string; onChange(v: string): void }) => {
  const { t } = useI18n();
  return <input autoFocus inputMode="decimal" placeholder="0" aria-label={t('sh.amount')} value={value}
    onChange={e => onChange(groupAmount(e.target.value))} className="!min-h-16 text-center !text-3xl font-semibold tabular-nums" />;
};

export function EntrySheet(props: Props) {
  if (props.kind === 'saving') return <SavingForm {...props} />;
  if (props.kind === 'recurring') return <RecurringForm {...props} />;
  if (props.kind === 'goal') return <GoalForm {...props} />;
  return <TxForm {...props} />;
}

function TxForm({ kind, state, mutate, onClose }: Props) {
  const { t, lang } = useI18n();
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
  return <Sheet title={type === 'income' ? t('sh.newIncome') : t('sh.newExpense')} onClose={onClose}>
    <AmountInput value={amount} onChange={setAmount} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <div className="flex flex-wrap gap-2">
      {categories.map(c => <button type="button" key={c} onClick={() => setCategory(c)} aria-pressed={c === category}
        className={`min-h-11 rounded-full px-4 text-sm ${c === category ? 'bg-accent text-on-accent' : 'bg-bg'}`}>{catLabel(lang, c)}</button>)}
    </div>
    <input placeholder={t('sh.tags')} value={tags} onChange={e => setTags(e.target.value)} />
    <input placeholder={t('sh.note')} value={note} maxLength={200} onChange={e => setNote(e.target.value)} />
    <input type="date" aria-label={t('sh.date')} value={date} max={L.today()} onChange={e => setDate(e.target.value || L.today())} />
    {plan && plan.total > 0 && <label className="flex items-center gap-3 rounded-xl bg-saving/10 p-3 text-sm">
      <input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} className="!min-h-0 !w-5 size-5 accent-saving" />
      <span><b>{t('sh.autoSave', { v: L.money(plan.total, currency, lang) })}</b>
        {plan.bonus > 0 && <span className="block text-hint">{t('sh.bonus', { v: L.money(plan.bonus, currency, lang) })}</span>}</span>
    </label>}
    <Button className="w-full" disabled={!minor} onClick={save}>{t('save')}</Button>
  </Sheet>;
}

function SavingForm({ state, mutate, onClose }: Props) {
  const { t, lang } = useI18n();
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(state.settings.currency);
  const [goalId, setGoalId] = useState(state.goals[0]?.id ?? '');
  const goal = state.goals.find(g => g.id === goalId);
  const minor = L.parseAmount(amount);
  const available = goal ? L.convert(L.goalSaved(state, goal.id), goal.currency, currency, state.settings.rate, state.settings.rubRate) : 0;
  const tooMuch = direction === 'out' && minor > available;
  const save = () => {
    const id = L.uid();
    mutate(s => L.addTx(s, { id, type: 'saving', amount: direction === 'in' ? minor : -minor, currency, date: L.today(),
      category: direction === 'in' ? 'Qo‘lda' : 'Jamg‘armadan', tags: [], note: '', goalId }));
    success(); onClose();
  };
  return <Sheet title={t('sh.saving')} onClose={onClose}>
    <Segmented value={direction} onChange={setDirection} options={[['in', t('btn.toSaving')], ['out', t('sh.out')]]} />
    <AmountInput value={amount} onChange={setAmount} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <Field label={t('sh.goal')}><select value={goalId} onChange={e => setGoalId(e.target.value)}>
      {state.goals.map(g => <option key={g.id} value={g.id}>{goalName(lang, g)}</option>)}</select></Field>
    {tooMuch && <p className="text-sm text-expense">{t('sh.tooMuch', { v: L.money(available, currency, lang) })}</p>}
    <Button className="w-full" disabled={!minor || !goal || tooMuch} onClick={save}>{t('save')}</Button>
  </Sheet>;
}

function RecurringForm({ state, mutate, onClose }: Props) {
  const { t, lang } = useI18n();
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
  return <Sheet title={t('sh.recTitle')} onClose={onClose}>
    <Segmented value={type} onChange={v => { setType(v); setCategory('Boshqa'); }} options={[['expense', t('rec.bill')], ['income', t('rec.income')]]} />
    <input placeholder={t('sh.recName')} maxLength={60} value={title} onChange={e => setTitle(e.target.value)} />
    <AmountInput value={amount} onChange={setAmount} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <Field label={t('sh.category')}><select value={category} onChange={e => setCategory(e.target.value)}>
      {categories.map(c => <option key={c} value={c}>{catLabel(lang, c)}</option>)}</select></Field>
    <Field label={t('sh.day')}><input inputMode="numeric" value={day} onChange={e => setDay(e.target.value)} /></Field>
    <Button className="w-full" disabled={!title.trim() || !minor || !Number.isInteger(d) || d < 1 || d > 31} onClick={save}>{t('save')}</Button>
  </Sheet>;
}

function GoalForm({ state, mutate, onClose }: Props) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [currency, setCurrency] = useState<Currency>(state.settings.currency);
  const minor = L.parseAmount(target);
  const save = () => {
    const id = L.uid();
    mutate(s => ({ ...s, goals: [...s.goals.filter(g => g.id !== id), { id, name: name.trim(), target: minor, currency, emergency: false }] }));
    success(); onClose();
  };
  return <Sheet title={t('sh.goalTitle')} onClose={onClose}>
    <input placeholder={t('sh.goalName')} maxLength={60} value={name} onChange={e => setName(e.target.value)} />
    <AmountInput value={target} onChange={setTarget} />
    <CurrencyPick value={currency} onChange={setCurrency} />
    <Button className="w-full" disabled={!name.trim() || !minor} onClick={save}>{t('save')}</Button>
  </Sheet>;
}
