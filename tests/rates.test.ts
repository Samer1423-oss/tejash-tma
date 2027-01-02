import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCbu } from '../src/shared/rates.ts';

const row = (Ccy: string, Rate: string, Nominal = '1', Date = '31.12.2026') => ({ Ccy, Rate, Nominal, Date, CcyNm_UZ: 'x' });
test('cbu.uz javobini o‘qiydi, nominalni hisobga oladi', () => {
  assert.deepEqual(parseCbu([row('EUR', '13049.46'), row('USD', '12303.85'), row('RUB', '155.2')]), { usd: 12303.85, rub: 155.2, date: '2026-12-31' });
  assert.equal(parseCbu([row('USD', '12303.85'), row('RUB', '1552', '10')])!.rub, 155.2);
  assert.equal(parseCbu([row('USD', '12303,85'), row('RUB', '155')])!.usd, 12303.85);
});
test('noto‘g‘ri yoki g‘alati javob rad etiladi', () => {
  assert.equal(parseCbu(null), null);
  assert.equal(parseCbu({}), null);
  assert.equal(parseCbu([row('USD', '12303')]), null);                    // RUB yo‘q
  assert.equal(parseCbu([row('USD', '1'), row('RUB', '155')]), null);     // mantiqsiz kurs
  assert.equal(parseCbu([row('USD', 'abc'), row('RUB', '155')]), null);
});
