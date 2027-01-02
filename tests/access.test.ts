import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createAccess, loadGate } from '../server/access.ts';

const setup = (t0 = 1_000_000) => {
  const clock = { now: t0 };
  const access = createAccess(new DatabaseSync(':memory:'), { ttlDays: 7, now: () => clock.now });
  return { access, clock };
};

test('loadGate: hammasi berilsa yoqiladi, aks holda o‘chiq', () => {
  assert.equal(loadGate({}), null);
  assert.equal(loadGate({ CARD_NUMBER: '8600123412341234', PRICE_UZS: '50000' }), null);   // ADMIN_TG_ID yo‘q
  const g = loadGate({ CARD_NUMBER: '8600123412341234', CARD_HOLDER: 'A B', PRICE_UZS: '50000', ADMIN_TG_ID: '42' })!;
  assert.deepEqual(g, { price: 50000, card: '8600 1234 1234 1234', holder: 'A B', adminId: 42, adminUsername: '' });
  const byName = loadGate({ CARD_NUMBER: '8600123412341234', PRICE_UZS: '10000', ADMIN_USERNAME: '@Some_Admin' })!;
  assert.deepEqual([byName.adminId, byName.adminUsername], [0, 'some_admin']);
  assert.equal(loadGate({ CARD_NUMBER: '8600123412341234', PRICE_UZS: '10000', ADMIN_USERNAME: 'x y' }), null);
});

test('profil: til va mavzu qisman yangilanadi, noto‘g‘ri qiymat e’tiborga olinmaydi', () => {
  const { access } = setup();
  assert.deepEqual(access.profile(1), { lang: null, theme: null, access: false });
  access.setProfile(1, { lang: 'ru' });
  access.setProfile(1, { theme: 'gold' });
  assert.deepEqual(access.profile(1), { lang: 'ru', theme: 'gold', access: false });
  access.setProfile(1, { lang: 'en' });
  assert.equal(access.profile(1).theme, 'gold');
  assert.equal(access.profile(2).lang, null);
});

test('to‘lov → tasdiq → kod faqat egasiga, bir marta ishlaydi', () => {
  const { access } = setup();
  const pay = access.createPayment(7);
  assert.equal(access.pendingPayment(7), pay);
  const ok = access.approvePayment(pay)!;
  assert.match(ok.code, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(ok.userId, 7);
  assert.equal(access.approvePayment(pay), null);       // ikki marta bosish
  assert.equal(access.rejectPayment(pay), null);        // qaror o‘zgarmaydi
  assert.equal(access.pendingPayment(7), null);
  assert.equal(access.hasAccess(7), false);
  assert.equal(access.redeem(8, ok.code), 'invalid');   // boshqa odam ishlata olmaydi
  assert.equal(access.hasAccess(8), false);
  assert.equal(access.redeem(7, ` ${ok.code.slice(0, 4).toLowerCase()}-${ok.code.slice(4)} `), 'ok');   // kichik harf, tire, bo‘shliq
  assert.equal(access.hasAccess(7), true);
  assert.equal(access.codeStatus(ok.code), 'used');
  assert.equal(access.redeem(7, ok.code), 'used');      // qayta ishlatib bo‘lmaydi
});

test('rad etilgan chek kod bermaydi, qayta yuborish mumkin', () => {
  const { access } = setup();
  const a = access.createPayment(5);
  assert.equal(access.rejectPayment(a), 5);
  assert.equal(access.approvePayment(a), null);
  assert.equal(access.pendingPayment(5), null);
  assert.ok(access.createPayment(5) > a);
});

test('kod muddati tugaydi', () => {
  const { access, clock } = setup();
  const { code } = access.approvePayment(access.createPayment(3))!;
  clock.now += 8 * 86_400_000;
  assert.equal(access.codeStatus(code), 'expired');
  assert.equal(access.redeem(3, code), 'expired');
  assert.equal(access.hasAccess(3), false);
  assert.equal(access.redeem(3, code), 'expired');
});

test('revoke: ishlatilgan kod ruxsatni ham olib tashlaydi; ID bo‘yicha ham', () => {
  const { access } = setup();
  const a = access.approvePayment(access.createPayment(11))!;
  assert.equal(access.redeem(11, a.code), 'ok');
  assert.equal(access.revoke(a.code), 1);
  assert.equal(access.hasAccess(11), false);
  assert.equal(access.codeStatus(a.code), 'revoked');
  assert.equal(access.redeem(11, a.code), 'revoked');
  assert.equal(access.revoke('NOSUCH12'), 0);
  access.grant(12);
  assert.equal(access.hasAccess(12), true);
  assert.equal(access.revoke('12'), 1);
  assert.equal(access.hasAccess(12), false);
});

test('ko‘p noto‘g‘ri urinishdan keyin vaqtincha bloklanadi', () => {
  const { access, clock } = setup();
  const { code } = access.approvePayment(access.createPayment(9))!;
  for (let i = 0; i < 8; i++) assert.equal(access.redeem(9, 'WRONG' + i + 'AB'), 'invalid');
  assert.equal(access.redeem(9, code), 'locked');
  clock.now += 61 * 60_000;
  assert.equal(access.redeem(9, code), 'ok');
});

test('sozlamalar jadvali: saqlanadi va yangilanadi', () => {
  const { access } = setup();
  assert.equal(access.getSetting('admin_id'), null);
  access.setSetting('admin_id', '5'); access.setSetting('admin_id', '6');
  assert.equal(access.getSetting('admin_id'), '6');
});
