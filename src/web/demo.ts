import * as L from '../shared/logic.ts';
import { emptyState, type State } from '../shared/types.ts';

/** Faqat sinov uchun: o‘ylab topilgan 5 oylik ma’lumot. */
export function demoState(): State {
  const now = L.today(), month = L.monthOf(now);
  let s = emptyState();
  const incomes = [7_500_000, 4_200_000, 9_800_000, 5_100_000, 6_400_000];
  incomes.forEach((som, i) => {
    const m = L.shiftMonth(month, i - 4);
    const date = (d: number) => (m === month ? now : `${m}-${String(d).padStart(2, '0')}`);
    s = L.addTx(s, { type: 'income', amount: som * 100, currency: 'UZS', date: date(5), category: 'Loyiha', tags: ['mijoz'], note: '' }, true);
    ([['Ijara', 2_000_000], ['Oziq-ovqat', 1_100_000 + i * 90_000], ['Transport', 350_000]] as const).forEach(([category, v]) => {
      s = L.addTx(s, { type: 'expense', amount: v * 100, currency: 'UZS', date: date(10), category, tags: [], note: '',
        ...(category === 'Ijara' ? { recurringId: 'rent', period: m } : {}) });
    });
  });
  s.goals.push({ id: 'laptop', name: 'Noutbuk', target: 800_00, currency: 'USD', emergency: false });
  s.recurring.push({ id: 'rent', type: 'expense', title: 'Ijara', amount: 200_000_000, currency: 'UZS', category: 'Ijara', day: 10 });
  return s;
}
