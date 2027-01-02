import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/shared/logic.ts';
import { toCsv } from '../src/shared/export.ts';
import { emptyState, type State } from '../src/shared/types.ts';

const m = (som: number) => som * 100;
const income = (s: State, som: number, date: string, auto = false) =>
  L.addTx(s, { type: 'income', amount: m(som), currency: 'UZS', date, category: 'Loyiha', tags: [], note: '' }, auto);
const history = () => income(income(emptyState(), 6_000_000, '2026-11-05'), 4_000_000, '2026-12-05');

test('bazaviy oy: o‘rtacha, minimal, joriy oy kirmaydi', () => {
  const s = income(history(), 99_000_000, '2027-01-01');
  assert.equal(L.baseline(s, '2027-01'), m(5_000_000));
  assert.equal(L.baseline({ ...s, settings: { ...s.settings, baselineMode: 'minimal' } }, '2027-01'), m(4_000_000));
  assert.equal(L.baseline(emptyState(), '2027-01'), null);
});
test('foiz + yaxshi oy bonusi', () => {
  const s = history();                                   // baza 5 mln
  assert.equal(L.savingPlan(s, m(3_000_000), 'UZS', '2027-01-02').total, m(300_000));
  assert.equal(L.savingPlan(s, m(7_000_000), 'UZS', '2027-01-02').total, m(1_700_000)); // 700k + 50% * 2 mln
  const full = income(s, 7_000_000, '2027-01-02', true);
  assert.equal(L.monthStats(full, '2027-01').saved, m(1_700_000));
  assert.equal(L.monthStats(full, '2027-01').free, m(5_300_000));
  assert.equal(L.removeTx(full, full.txs.at(-2)!.id).txs.length, s.txs.length);
});
test('yostiqcha to‘lsa ortgani keyingi maqsadga', () => {
  const s = emptyState();
  s.goals[0].target = m(100);
  s.goals.push({ id: 'trip', name: 'Sayohat', target: m(1000), currency: 'UZS', emergency: false });
  assert.deepEqual(L.allocate(s, m(250), 'UZS'), [{ goalId: 'cushion', amount: m(100) }, { goalId: 'trip', amount: m(150) }]);
});
test('o‘tgan oy qoldig‘i o‘sha oy sanasiga yoziladi va ikki marta o‘tmaydi', () => {
  const s = L.sweepLeftover(history(), '2026-12', '2027-01-01');
  assert.equal(s.txs.at(-1)!.date, '2026-12-31');
  assert.equal(L.leftoverFor(s, '2026-12'), 0);
});
test('doimiy to‘lov bir oyda bir marta; 31-kun qisqa oyda suriladi', () => {
  const s = emptyState();
  s.recurring.push({ id: 'r', type: 'expense', title: 'Ijara', amount: m(100), currency: 'UZS', category: 'Ijara', day: 31 });
  assert.equal(L.schedule(s, '2027-02', '2027-02-27')[0].due, '2027-02-28');
  assert.match(L.reminders(s, '2027-02-27')[0], /Ijara/);
  const once = L.confirmRecurring(s, s.recurring[0], '2027-02', '2027-02-27');
  assert.equal(L.confirmRecurring(once, s.recurring[0], '2027-02', '2027-02-27').txs.length, 1);
});
test('valyuta, formatlash, CSV himoyasi', () => {
  assert.equal(L.convert(100_00, 'USD', 'UZS', 12000), m(1_200_000));
  assert.equal(L.money(m(1_250_000), 'UZS'), '1 250 000 so‘m');
  assert.equal(L.parseAmount('1 200,50'), 120050);
  assert.equal(L.parseAmount('-5'), 0);
  const s = L.addTx(emptyState(), { type: 'expense', amount: 100, currency: 'UZS', date: '2027-01-01', category: 'Boshqa', tags: [], note: '=1+1' });
  assert.match(toCsv(s), /"'=1\+1"/);
});
test('rubl: konvertatsiya, formatlash, eski yozuvlar (rubRate yo‘q) buzilmaydi', () => {
  assert.equal(L.convert(100_00, 'RUB', 'UZS', 12000, 150), m(15_000));
  assert.equal(L.convert(m(15_000), 'UZS', 'RUB', 12000, 150), 100_00);
  assert.equal(L.convert(10_00, 'USD', 'RUB', 12000, 150), 800_00);          // $10 = 800 ₽ (12000/150 = 80)
  assert.equal(L.convert(100_00, 'USD', 'UZS', 12000), m(1_200_000));         // avvalgi hisob o‘zgarmagan
  assert.equal(L.money(1_250_050, 'RUB'), '12 500.50 ₽');
  assert.equal(L.money(m(3000), 'RUB'), '3 000 ₽');
  let s = emptyState();
  s.settings.rubRate = 160;
  s = L.addTx(s, { type: 'income', amount: m(1000), currency: 'RUB', date: '2027-01-05', category: 'Maosh', tags: [], note: '' });
  assert.equal(s.txs[0].rubRate, 160);
  assert.equal(L.monthStats(s, '2027-01').income, m(160_000));               // 1000 ₽ × 160 = 160 000 so‘m
  s.settings.rubRate = 200;                                                   // keyin kurs o‘zgarsa, eski yozuv o‘z kursida qoladi
  assert.equal(L.monthStats(s, '2027-01').income, m(160_000));
  const old = { ...s.txs[0] }; delete old.rubRate;
  assert.equal(L.monthStats({ ...s, txs: [old] }, '2027-01').income, m(150_000));
});
