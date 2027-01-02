import { DEFAULT_LANG, t, unitSum, type Lang } from './i18n.ts';
import { DEFAULT_RUB_RATE, type Currency, type Recurring, type State, type Tx } from './types.ts';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- Sana (Toshkent vaqti) ----------
export const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(now);
export const monthOf = (date: string) => date.slice(0, 7);
export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}
export function daysIn(month: string) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

// ---------- Valyuta ----------
/** rate: 1 USD = ? UZS, rub: 1 RUB = ? UZS. Hammasi UZS orqali hisoblanadi. */
export function convert(amount: number, from: Currency, to: Currency, rate: number, rub: number = DEFAULT_RUB_RATE) {
  if (from === to) return amount;
  const uzs = (c: Currency) => (c === 'USD' ? rate : c === 'RUB' ? rub : 1);
  return Math.round((amount * uzs(from)) / uzs(to));
}
const inBase = (s: State, t: Tx) => convert(t.amount, t.currency, s.settings.currency, t.rate, t.rubRate);
function fmt(minor: number, currency: Currency) {
  const value = minor / 100;
  const digits = currency !== 'UZS' && minor % 100 !== 0 ? 2 : 0;
  const [int, frac] = Math.abs(value).toFixed(digits).split('.');
  const text = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (frac ? '.' + frac : '');
  return { text, sign: value < 0 && /[1-9]/.test(text) ? '−' : '' };
}
export function money(minor: number, currency: Currency, lang: Lang = DEFAULT_LANG) {
  const { text, sign } = fmt(minor, currency);
  return currency === 'USD' ? `${sign}$${text}` : currency === 'RUB' ? `${sign}${text} ₽` : `${sign}${text} ${unitSum(lang)}`;
}
/** Birliksiz yozuv (kartochkalar uchun): 1 250 000 yoki $12. */
export function moneyShort(minor: number, currency: Currency) {
  const { text, sign } = fmt(minor, currency);
  return currency === 'USD' ? `${sign}$${text}` : currency === 'RUB' ? `${sign}${text} ₽` : `${sign}${text}`;
}
export function parseAmount(input: string): number {
  const n = Number(input.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= 1e12 ? Math.round(n * 100) : 0;
}

// ---------- Oylik hisob ----------
export function monthStats(s: State, month: string) {
  let income = 0, expense = 0, saved = 0;
  for (const t of s.txs) {
    if (monthOf(t.date) !== month) continue;
    if (t.type === 'income') income += inBase(s, t);
    else if (t.type === 'expense') expense += inBase(s, t);
    else saved += inBase(s, t);
  }
  return { income, expense, saved, free: income - expense - saved, savingRate: income > 0 ? Math.round((saved / income) * 100) : 0 };
}
/** Hamyondagi jami erkin pul (barcha oylar). */
export const walletBalance = (s: State) =>
  s.txs.reduce((sum, t) => sum + (t.type === 'income' ? 1 : -1) * inBase(s, t), 0);

/** Bazaviy oy: oxirgi 6 tagacha TUGAGAN oy bo‘yicha o‘rtacha yoki minimal daromad. */
export function baseline(s: State, month: string): number | null {
  const { baselineMode, manualBaseline } = s.settings;
  if (baselineMode === 'manual') return manualBaseline > 0 ? manualBaseline : null;
  const first = s.txs.filter(t => t.type === 'income').map(t => monthOf(t.date)).sort()[0];
  if (!first) return null;
  const values: number[] = [];
  for (let i = 1; i <= 6; i++) {
    const m = shiftMonth(month, -i);
    if (m < first) break;
    values.push(monthStats(s, m).income);   // daromadsiz oy ham hisobga olinadi
  }
  if (!values.length) return null;
  return baselineMode === 'minimal' ? Math.min(...values) : Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

// ---------- Jamg‘arma ----------
export function goalSaved(s: State, goalId: string) {
  const goal = s.goals.find(g => g.id === goalId);
  if (!goal) return 0;
  return s.txs.filter(t => t.type === 'saving' && t.goalId === goalId)
    .reduce((sum, t) => sum + convert(t.amount, t.currency, goal.currency, t.rate, t.rubRate), 0);
}
/** Summani taqsimlaydi: avval yostiqcha, to‘lsa keyingi maqsadlar, ortgani yostiqchaga. */
export function allocate(s: State, amount: number, currency: Currency) {
  const ordered = [...s.goals].sort((a, b) => Number(b.emergency) - Number(a.emergency));
  const parts: { goalId: string; amount: number }[] = [];
  let left = amount;
  for (const g of ordered) {
    const room = convert(Math.max(0, g.target - goalSaved(s, g.id)), g.currency, currency, s.settings.rate, s.settings.rubRate);
    const part = Math.min(room, left);
    if (part > 0) { parts.push({ goalId: g.id, amount: part }); left -= part; }
  }
  if (left > 0 && ordered[0]) {
    const existing = parts.find(p => p.goalId === ordered[0].id);
    if (existing) existing.amount += left; else parts.push({ goalId: ordered[0].id, amount: left });
  }
  return parts;
}
/** Yangi kirimdan qancha tejash tavsiya etiladi (foiz + "yaxshi oy" bonusi). */
export function savingPlan(s: State, amount: number, currency: Currency, date: string) {
  const { percent, bonusShare, rate, rubRate, currency: base } = s.settings;
  const norm = baseline(s, monthOf(date));
  const before = monthStats(s, monthOf(date)).income;
  const added = convert(amount, currency, base, rate, rubRate);
  const excess = norm === null || norm <= 0 ? 0 : Math.max(0, before + added - norm) - Math.max(0, before - norm);
  const fromPercent = Math.round((amount * percent) / 100);
  const bonus = Math.round((convert(excess, base, currency, rate, rubRate) * bonusShare) / 100);
  return { fromPercent, bonus, total: Math.min(amount, fromPercent + bonus) };
}

// ---------- Amallar (har biri yangi State qaytaradi) ----------
type NewTx = Omit<Tx, 'id' | 'rate' | 'rubRate'> & { id?: string };
export function addTx(s: State, input: NewTx, autoSave = false): State {
  const tx: Tx = { ...input, id: input.id ?? uid(), rate: s.settings.rate, rubRate: s.settings.rubRate };
  if (s.txs.some(t => t.id === tx.id)) return s;
  const extra: Tx[] = [];
  if (autoSave && tx.type === 'income') {
    const { total } = savingPlan(s, tx.amount, tx.currency, tx.date);
    for (const p of allocate(s, total, tx.currency)) {
      extra.push({ id: `${tx.id}-${p.goalId}`, type: 'saving', amount: p.amount, currency: tx.currency, rate: tx.rate, rubRate: tx.rubRate,
        date: tx.date, category: 'Avto-tejash', tags: [], note: '', goalId: p.goalId, parentId: tx.id });
    }
  }
  return { ...s, txs: [...s.txs, tx, ...extra] };
}
export const removeTx = (s: State, id: string): State => ({ ...s, txs: s.txs.filter(t => t.id !== id && t.parentId !== id) });

/** Oy oxiridagi erkin qoldiqni jamg‘armaga o‘tkazish. */
export function leftoverFor(s: State, month: string) {
  return Math.max(0, Math.min(monthStats(s, month).free, walletBalance(s)));
}
export function sweepLeftover(s: State, month: string, now: string): State {
  const amount = leftoverFor(s, month);
  if (!amount) return s;
  const date = month === monthOf(now) ? now : `${month}-${daysIn(month)}`;
  return allocate(s, amount, s.settings.currency).reduce((acc, p) => addTx(acc, {
    type: 'saving', amount: p.amount, currency: s.settings.currency, date, category: 'Oy qoldig‘i', tags: [], note: '', goalId: p.goalId,
  }), s);
}

// ---------- Doimiy to‘lovlar ----------
export function schedule(s: State, month: string, now: string) {
  return s.recurring.map(r => {
    const due = `${month}-${String(Math.min(r.day, daysIn(month))).padStart(2, '0')}`;
    const done = s.txs.some(t => t.recurringId === r.id && t.period === month);
    return { ...r, due, done, inDays: daysBetween(now, due) };
  }).sort((a, b) => a.due.localeCompare(b.due));
}
export function confirmRecurring(s: State, r: Recurring, month: string, now: string): State {
  return addTx(s, { id: `${r.id}-${month}`, type: r.type, amount: r.amount, currency: r.currency, date: now,
    category: r.category, tags: [], note: r.title, recurringId: r.id, period: month }, r.type === 'income');
}

// ---------- Yumshoq eslatmalar (ilova va bot uchun bir xil) ----------
export function reminders(s: State, now: string, lang: Lang = DEFAULT_LANG): string[] {
  const out: string[] = [];
  const month = monthOf(now);
  const day = Number(now.slice(8));
  const { remindIncome, remindBills, remindMonth, currency } = s.settings;
  if (remindBills) {
    for (const r of schedule(s, month, now)) {
      if (r.done || r.type !== 'expense' || r.inDays > 3) continue;
      const when = r.inDays < 0 ? t(lang, 'rem.overdue') : r.inDays === 0 ? t(lang, 'rem.today') : t(lang, 'rem.inDays', { n: r.inDays });
      out.push(t(lang, 'rem.bill', { title: r.title, v: money(r.amount, r.currency, lang), when }));
    }
  }
  if (remindIncome) {
    const last = s.txs.filter(t => t.type === 'income').map(t => t.date).sort().at(-1);
    if (last && daysBetween(last, now) >= 7) out.push(t(lang, 'rem.noIncome'));
  }
  if (remindMonth) {
    const target = day <= 3 ? shiftMonth(month, -1) : day >= daysIn(month) - 1 ? month : null;
    if (target && s.txs.some(t => monthOf(t.date) === target)) {
      const left = leftoverFor(s, target);
      out.push(left ? t(lang, 'rem.monthLeft', { v: money(left, currency, lang) }) : t(lang, 'rem.monthReview'));
    }
  }
  return out;
}
