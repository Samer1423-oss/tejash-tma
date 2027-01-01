import type { State } from './types.ts';

function cell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;   // Excel formula in'eksiyasidan himoya
  return `"${safe.replace(/"/g, '""')}"`;
}
const names = { income: 'daromad', expense: 'chiqim', saving: 'tejash' };

export function toCsv(s: State) {
  const head = 'sana,turi,summa,valyuta,kurs,kategoriya,teglar,izoh,maqsad';
  const rows = [...s.txs].sort((a, b) => a.date.localeCompare(b.date)).map(t => [
    t.date, names[t.type], String(t.amount / 100), t.currency, String(t.rate),
    cell(t.category), cell(t.tags.join(' ')), cell(t.note), cell(s.goals.find(g => g.id === t.goalId)?.name ?? ''),
  ].join(','));
  return '\uFEFF' + [head, ...rows].join('\n');
}
export function exportFile(s: State, format: 'csv' | 'json') {
  return format === 'csv'
    ? { name: 'tejash.csv', mime: 'text/csv', body: toCsv(s) }
    : { name: 'tejash.json', mime: 'application/json', body: JSON.stringify(s, null, 2) };
}
