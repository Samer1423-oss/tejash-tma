import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, CATEGORIES, activeIds, findApp, loc, parseDeepLink, searchApps } from '../src/shared/appsCatalog.ts';
import { LANG_IDS } from '../src/shared/i18n.ts';
import { stateSchema } from '../src/shared/schema.ts';
import { emptyState } from '../src/shared/types.ts';

test('katalog: id lar noyob, kamida 5 modul, har kategoriya mavjud, matnlar to‘liq', () => {
  const ids = CATALOG.map(a => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['core', 'reserve', 'recurring', 'goals', 'export']) assert.ok(findApp(id), id);
  const cats = new Set(CATEGORIES.map(c => c.id));
  for (const a of CATALOG) {
    assert.ok(cats.has(a.category), a.id);
    for (const l of [a.name, a.tagline, a.about, ...a.features, ...a.previews.map(p => p.caption)])
      for (const lang of LANG_IDS) assert.ok(loc(l, lang).trim().length > 0, `${a.id}/${lang}`);
    assert.ok(a.features.length >= 3 && a.previews.length >= 1);
  }
  assert.notEqual(loc(CATALOG[0].tagline, 'uz-cyrl'), loc(CATALOG[0].tagline, 'uz'));   // kirill o‘zbek lotindan chiqadi
});

test('deep link: ?m= va startapp; noma’lum id yoki begona matn e’tiborsiz', () => {
  assert.equal(parseDeepLink('?m=goals'), 'goals');
  assert.equal(parseDeepLink('', 'Export'), 'export');
  assert.equal(parseDeepLink('?m=goals', 'export'), 'goals');
  assert.equal(parseDeepLink('?m=<script>'), null);
  assert.equal(parseDeepLink('', null), null);
});

test('faol modullar: asosiy doim; faollashtirilgan va ma’lumoti borlar ham', () => {
  const s = emptyState();
  assert.deepEqual([...activeIds(null)], ['core']);
  assert.deepEqual([...activeIds(s)], ['core']);
  assert.deepEqual([...activeIds({ ...s, modules: ['reserve', 'yo‘q'] })].sort(), ['core', 'reserve']);
  const withData = { ...s, recurring: [{ id: 'r', type: 'expense' as const, title: 'x', amount: 1, currency: 'UZS' as const, category: 'Ijara', day: 1 }], goals: [...s.goals, { id: 'g', name: 'Telefon', target: 1, currency: 'UZS' as const, emergency: false }] };
  assert.ok(activeIds(withData).has('recurring') && activeIds(withData).has('goals'));
});

test('qidiruv tilga qarab; sxema modules maydonini qabul qiladi', () => {
  assert.deepEqual(searchApps(CATALOG, 'maqsad', 'uz').map(a => a.id), ['goals']);
  assert.ok(searchApps(CATALOG, 'экспорт', 'ru').some(a => a.id === 'export'));
  assert.equal(searchApps(CATALOG, '', 'en').length, CATALOG.length);
  assert.equal(searchApps(CATALOG, 'zzzz', 'en').length, 0);
  assert.ok(stateSchema.safeParse({ ...emptyState(), modules: ['reserve'] }).success);
  assert.ok(stateSchema.safeParse(emptyState()).success);
});
