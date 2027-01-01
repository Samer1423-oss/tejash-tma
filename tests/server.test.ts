import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.ts';
import { verifyInitData } from '../server/auth.ts';
import { openDb } from '../server/db.ts';
import { emptyState } from '../src/shared/types.ts';

const token = '1:test';
function sign(userId: number, authDate = Math.floor(Date.now() / 1000)) {
  const data: Record<string, string> = { auth_date: String(authDate), user: JSON.stringify({ id: userId }) };
  const check = Object.keys(data).sort().map(k => `${k}=${data[k]}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  return new URLSearchParams({ ...data, hash: createHmac('sha256', secret).update(check).digest('hex') }).toString();
}
test('initData: to‘g‘ri, soxta va eskirgan', () => {
  assert.equal(verifyInitData(sign(7), token), 7);
  assert.equal(verifyInitData(sign(7).replace('%3A7', '%3A8'), token), null);
  assert.equal(verifyInitData(sign(7, 1000), token), null);
});
test('API: saqlash, ziddiyat, begona foydalanuvchi ko‘rmaydi', async () => {
  const db = openDb(':memory:', 'a'.repeat(64));
  const server = createApp(db, token).listen(0);
  const url = `http://localhost:${(server.address() as AddressInfo).port}/api/state`;
  const call = (user: number, method = 'GET', body?: unknown) => fetch(url, {
    method, headers: { authorization: `tma ${sign(user)}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  try {
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await call(1, 'PUT', { state: emptyState(), rev: 0 })).status, 200);
    assert.equal((await call(1, 'PUT', { state: emptyState(), rev: 0 })).status, 409);
    assert.equal((await call(1, 'PUT', { state: { bad: 1 }, rev: 1 })).status, 400);
    assert.equal((await (await call(2)).json()).state, null);
    assert.ok(!db.all()[0].data.includes('Moliyaviy'));   // diskda shifrlangan
  } finally { server.close(); }
});
