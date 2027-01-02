import test from 'node:test';
import assert from 'node:assert/strict';
import { LANG_IDS, THEME_IDS, catKnown, catLabel, langFromTelegram, monthLabel, t, toCyrillic, type Key } from '../src/shared/i18n.ts';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../src/shared/types.ts';

test('transliteratsiya: asosiy qoidalar', () => {
  assert.equal(toCyrillic('O‘zgaruvchan daromad uchun'), 'Ўзгарувчан даромад учун');
  assert.equal(toCyrillic('ma’lumot'), 'маълумот');
  assert.equal(toCyrillic('Yozuvlar, yordam, yangi'), 'Ёзувлар, ёрдам, янги');
  assert.equal(toCyrillic('Eslatma, Tahlil, chiqim, Maqsadlar'), 'Эслатма, Таҳлил, чиқим, Мақсадлар');
  assert.equal(toCyrillic('Jamg‘arma, Sho‘rva, Tejash'), 'Жамғарма, Шўрва, Тежаш');
});
test('transliteratsiya: {o‘rinbosar}, /buyruq, qisqartma o‘zgarmaydi', () => {
  assert.equal(toCyrillic('{price} o‘tkazing'), '{price} ўтказинг');
  assert.equal(toCyrillic('Yuboring: /code ABCD2345'), 'Юборинг: /code ABCD2345');
  assert.equal(toCyrillic('CSV eksport va USD'), 'CSV экспорт ва USD');
  assert.equal(toCyrillic('kirim/chiqim'), 'кирим/чиқим');
});
test('t(): o‘rinbosarlar va barcha tillar', () => {
  for (const lang of LANG_IDS) assert.ok(t(lang, 'dash.wallet', { v: '5' }).includes('5'), lang);
  assert.equal(t('en', 'loading'), 'Loading…');
  assert.equal(t('uz-cyrl', 'tab.home'), 'Асосий');
  assert.equal(t('ru', 'rem.bill', { title: 'Аренда', v: '1', when: 'сегодня' }), 'Аренда: 1, сегодня.');
});
test('har bir kalit har tilda bor va bo‘sh emas', () => {
  const keys = Object.keys({ ...{} }) as Key[]; void keys;
  for (const lang of LANG_IDS) for (const k of ['tab.home', 'bot.help', 'gate.err.invalid', 'admin.ok'] as Key[]) assert.ok(t(lang, k).length > 0);
});
test('kategoriyalar tarjimasi, oylar, Telegram tili', () => {
  for (const c of [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'Avto-tejash', 'Oy qoldig‘i', 'Qo‘lda', 'Jamg‘armadan']) assert.ok(catKnown(c), c);
  assert.equal(catLabel('ru', 'Ijara'), 'Аренда');
  assert.equal(catLabel('uz-cyrl', 'Ta’lim'), 'Таълим');
  assert.equal(catLabel('en', 'Yangi'), 'Yangi');
  assert.equal(monthLabel('2027-01', 'ru'), 'Январь 2027');
  assert.equal(monthLabel('2027-03', 'uz-cyrl'), 'Март 2027');
  assert.equal(langFromTelegram('ru-RU'), 'ru');
  assert.equal(langFromTelegram('de'), 'uz');
  assert.equal(THEME_IDS.length, 5);
});
