import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { loadGate, type Gate } from '../server/access.ts';
import { verifyInitData as verifyNode } from '../server/auth.ts';
import { emptyState } from '../src/shared/types.ts';
import { createHandler, type Deps } from '../worker/app.ts';
import { verifyInitData } from '../worker/auth.ts';
import { importKey, open, seal, webhookSecret } from '../worker/crypto.ts';

const token = '1:test', ORIGIN = 'https://tejash.example.workers.dev';
function sign(userId: number, authDate = Math.floor(Date.now() / 1000)) {
  const data: Record<string, string> = { auth_date: String(authDate), user: JSON.stringify({ id: userId }) };
  const check = Object.keys(data).sort().map(k => `${k}=${data[k]}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  return new URLSearchParams({ ...data, hash: createHmac('sha256', secret).update(check).digest('hex') }).toString();
}
const gateEnv = { CARD_NUMBER: '4111111111111111', CARD_HOLDER: 'Test Holder', PRICE_UZS: '10000', ADMIN_USERNAME: '@Boss_Admin' };

async function setup(opts: { gate?: Gate | null; now?: () => number; sql?: DatabaseSync } = {}) {
  const sql = opts.sql ?? new DatabaseSync(':memory:');
  const calls: { method: string; body: any }[] = [];
  const docs: string[] = [];
  const deps: Deps = {
    sql, token, secret: 'ixtiyoriy uzun maxfiy qator', gate: opts.gate === undefined ? loadGate(gateEnv) : opts.gate, now: opts.now,
    call: async (method, body) => { calls.push({ method, body }); return { ok: true, result: method === 'getMe' ? { username: 'tejash_bot' } : true }; },
    sendDocument: async (_c, name) => { docs.push(name); return true; },
  };
  const h = await createHandler(deps);
  const api = (user: number | null, path: string, method = 'GET', body?: unknown) => h.fetch(new Request(ORIGIN + path, {
    method, headers: { ...(user ? { authorization: `tma ${sign(user)}` } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
  }));
  const hook = async (update: unknown, secret?: string) => h.fetch(new Request(ORIGIN + '/telegram', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': secret ?? await webhookSecret(token) }, body: JSON.stringify(update),
  }));
  return { h, sql, calls, docs, api, hook, deps };
}

test('WebCrypto initData Node versiyasi bilan bir xil natija beradi', async () => {
  assert.equal(await verifyInitData(sign(7), token), 7);
  assert.equal(verifyNode(sign(7), token), 7);
  assert.equal(await verifyInitData(sign(7).replace('%3A7', '%3A8'), token), null);
  assert.equal(await verifyInitData(sign(7, 1000), token), null);
  assert.equal(await verifyInitData('auth_date=1&hash=zz', token), null);
  assert.equal(await verifyInitData(sign(7), 'boshqa:token'), null);
});

test('shifrlash: qaytadi, boshqa foydalanuvchi yoki kalit bilan ochilmaydi', async () => {
  const key = await importKey('maxfiy');
  const blob = await seal(key, 5, '{"a":"Moliyaviy"}');
  assert.ok(!blob.includes('Moliyaviy'));
  assert.equal(await open(key, 5, blob), '{"a":"Moliyaviy"}');
  await assert.rejects(open(key, 6, blob));
  await assert.rejects(open(await importKey('boshqa'), 5, blob));
  assert.equal((await importKey('a'.repeat(64))).type, 'secret');
});

test('API: to‘lov o‘chiq — saqlash, ziddiyat (409), tekshiruv, begona ko‘rmaydi, shifrlangan', async () => {
  const { api, sql, docs } = await setup({ gate: null });
  assert.equal((await api(null, '/api/state')).status, 401);
  assert.equal((await api(1, '/api/state', 'PUT', { state: emptyState(), rev: 0 })).status, 200);
  assert.equal((await api(1, '/api/state', 'PUT', { state: emptyState(), rev: 0 })).status, 409);
  const conflict = await (await api(1, '/api/state', 'PUT', { state: emptyState(), rev: 0 })).json();
  assert.equal(conflict.rev, 1);
  assert.equal((await api(1, '/api/state', 'PUT', { state: { bad: 1 }, rev: 1 })).status, 400);
  assert.equal((await (await api(2, '/api/state')).json()).state, null);
  const mine = await (await api(1, '/api/state')).json();
  assert.equal(mine.state.goals[0].name, 'Moliyaviy yostiqcha');
  assert.ok(!(sql.prepare('SELECT data FROM users').get() as { data: string }).data.includes('Moliyaviy'));
  assert.equal((await api(1, '/api/export', 'POST', { format: 'csv' })).status, 200);
  assert.deepEqual(docs, ['tejash.csv']);
  assert.equal((await api(1, '/api/state', 'DELETE')).status, 200);
  assert.equal((await (await api(1, '/api/state')).json()).state, null);
  assert.equal((await api(1, '/api/nope')).status, 404);
});

test('API: to‘lov yoqilgan — ruxsatsiz 403, profil va kod ochiq, kod faqat egasiga', async () => {
  const { api, h } = await setup();
  assert.equal((await api(1, '/api/state')).status, 403);
  const p = await (await api(1, '/api/profile')).json();
  assert.equal(p.access, false);
  assert.equal(p.gate.card, '4111 1111 1111 1111');
  assert.equal(p.gate.price, 10000);
  assert.equal((await api(1, '/api/redeem', 'POST', { code: 'ABCD2345' })).status, 400);
  const { code } = h.access.approvePayment(h.access.createPayment(1))!;
  assert.equal((await api(2, '/api/redeem', 'POST', { code })).status, 400);
  assert.equal((await api(1, '/api/redeem', 'POST', { code })).status, 200);
  assert.equal((await api(1, '/api/redeem', 'POST', { code })).status, 400);
  assert.equal((await api(1, '/api/state')).status, 200);
  assert.equal((await api(2, '/api/state')).status, 403);
  assert.equal((await (await api(1, '/api/profile')).json()).gate, null);
  assert.equal((await api(1, '/api/profile', 'PUT', { lang: 'ru', theme: 'gold' })).status, 200);
  assert.equal((await api(1, '/api/profile', 'PUT', { lang: 'de' })).status, 400);
  assert.equal((await (await api(1, '/api/profile')).json()).lang, 'ru');
  h.access.revoke(code);
  assert.equal((await api(1, '/api/state')).status, 403);
});

test('webhook: noto‘g‘ri maxfiy so‘z rad etiladi; /start javobi ilova manzili bilan', async () => {
  const { hook, calls } = await setup();
  const update = { update_id: 1, message: { message_id: 1, chat: { id: 5, type: 'private' }, from: { id: 5, first_name: 'Ali', language_code: 'ru' }, text: '/start' } };
  assert.equal((await hook(update, 'wrong-secret')).status, 403);
  assert.equal(calls.length, 0);
  assert.equal((await hook(update)).status, 200);
  const sent = calls.filter(c => c.method === 'sendMessage').at(-1)!;   // oxirgisi: salom + tugma (oldin tanishtiruv)
  assert.equal(sent.body.chat_id, 5);
  assert.equal(sent.body.reply_markup.inline_keyboard[0][0].web_app.url, ORIGIN);
  assert.match(sent.body.text, /\/pay/);                        // ruxsatsiz: to‘lov haqida
  assert.equal((await hook({ update_id: 2, garbage: true })).status, 200);
});

test('/setup: webhook, menyu, buyruqlar; admin username birinchi /start da bog‘lanadi va qayta ishga tushganda saqlanadi', async () => {
  const sql = new DatabaseSync(':memory:');
  const a = await setup({ sql });
  const res = await a.h.fetch(new Request(ORIGIN + '/setup'));
  const body = await res.text();
  assert.match(body, /webhook: ok/); assert.match(body, /bot: @tejash_bot/); assert.match(body, /boss_admin/);
  const wh = a.calls.find(c => c.method === 'setWebhook')!.body;
  assert.equal(wh.url, ORIGIN + '/telegram');
  assert.equal(wh.secret_token, await webhookSecret(token));
  assert.ok(a.calls.some(c => c.method === 'setChatMenuButton' && c.body.menu_button.web_app.url === ORIGIN));
  assert.equal(a.calls.filter(c => c.method === 'setMyCommands').length, 3);

  const start = (id: number, username: string) => ({ update_id: id, message: { message_id: id, chat: { id, type: 'private' }, from: { id, first_name: 'X', username, language_code: 'uz' }, text: '/start' } });
  await a.hook(start(900, 'Boss_Admin'));
  assert.equal(a.deps.gate!.adminId, 900);
  const b = await setup({ sql });                                   // "qayta ishga tushish": yangi gate, o‘sha baza
  assert.equal(b.deps.gate!.adminId, 900);
});

test('chek → admin → kod → ilova: webhook orqali to‘liq oqim', async () => {
  const { hook, calls, api } = await setup({ gate: loadGate({ ...gateEnv, ADMIN_TG_ID: '900' }) });
  const msg = (id: number, extra: object) => ({ update_id: id, message: { message_id: id, chat: { id: 5, type: 'private' }, from: { id: 5, first_name: 'Ali', language_code: 'uz' }, ...extra } });
  await hook(msg(1, { photo: [{}] }));
  const copy = calls.find(c => c.method === 'copyMessage')!;
  assert.equal(copy.body.chat_id, 900);
  await hook({ update_id: 2, callback_query: { id: 'q', from: { id: 900 }, data: copy.body.reply_markup.inline_keyboard[0][0].callback_data, message: { message_id: 3, chat: { id: 900 } } } });
  const codeMsg = calls.filter(c => c.method === 'sendMessage' && c.body.chat_id === 5).at(-1)!.body.text as string;
  const code = /kodingiz: ([A-Z2-9]{8})/.exec(codeMsg)![1];
  assert.equal((await api(5, '/api/state')).status, 403);
  assert.equal((await api(5, '/api/redeem', 'POST', { code })).status, 200);
  assert.equal((await api(5, '/api/state')).status, 200);
});

test('cron: 19:00 da faqat ruxsati borlarga, kuniga bir marta, navbat tiqilmaydi', async () => {
  let t = Date.parse('2027-01-02T14:00:00Z');                        // Toshkent 19:00
  const { h, calls, api, hook } = await setup({ now: () => t, gate: loadGate({ ...gateEnv, ADMIN_TG_ID: '900' }) });
  await h.fetch(new Request(ORIGIN + '/setup'));
  h.access.grant(1); // to‘lagan
  const state = emptyState();
  state.recurring.push({ id: 'r', type: 'expense', title: 'Ijara', amount: 100, currency: 'UZS', category: 'Ijara', day: 3 });
  const put = async (u: number) => { t += 1; const r = await fetch0(u); return r; };
  async function fetch0(u: number) {
    const res = await h.fetch(new Request(ORIGIN + '/api/state', { method: 'PUT', headers: { authorization: `tma ${sign(u)}`, 'content-type': 'application/json' }, body: JSON.stringify({ state, rev: 0 }) }));
    return res.status;
  }
  t = Date.parse('2027-01-02T14:00:00Z');
  assert.equal(await fetch0(1), 200);
  h.access.grant(2); assert.equal(await fetch0(2), 200); h.access.revoke('2');    // 2-foydalanuvchi ruxsatni yo‘qotgan
  void put; void api; void hook;
  await h.cron();
  const reminders = calls.filter(c => c.method === 'sendMessage' && /Ijara/.test(c.body.text));
  assert.deepEqual(reminders.map(c => c.body.chat_id), [1]);
  assert.match(reminders[0].body.text, /1 kundan keyin/);
  await h.cron();
  assert.equal(calls.filter(c => c.method === 'sendMessage' && /Ijara/.test(c.body.text)).length, 1);   // qayta yuborilmaydi
  t = Date.parse('2027-01-02T10:00:00Z');                              // 15:00 Toshkent: vaqti emas
  const before = calls.length;
  await h.cron();
  assert.equal(calls.length, before);
});

test('/api/rates: keshlanadi, manba ishlamasa eskisi qaytadi, ruxsatsiz foydalanuvchiga ham ochiq', async () => {
  let t = Date.parse('2027-01-02T05:00:00Z'), calls = 0, fail = false;
  const { api, deps } = await setup({ now: () => t });
  deps.fetchRates = async () => { calls++; if (fail) throw new Error('net'); return { usd: 12300, rub: 155, date: '2027-01-02' }; };
  const h2 = await createHandler(deps);                                   // fetchRates bilan qayta yaratamiz (bir xil baza)
  const get = (u: number) => h2.fetch(new Request(ORIGIN + '/api/rates', { headers: { authorization: `tma ${sign(u)}` } }));
  const a = await (await get(1)).json();                                  // 1 — to‘lamagan, baribir ko‘radi
  assert.equal(a.usd, 12300); assert.equal(calls, 1);
  await get(2); assert.equal(calls, 1);                                   // kesh
  t += 7 * 3_600_000; fail = true;                                        // kesh eskirdi, manba yiqildi
  const b = await get(1); assert.equal(b.status, 200); assert.equal((await b.json()).rub, 155);
  assert.equal((await h2.fetch(new Request(ORIGIN + '/api/rates'))).status, 401);
  void api;
});
test('/api/rates: manba va kesh yo‘q bo‘lsa 503', async () => {
  const { api } = await setup();
  assert.equal((await api(1, '/api/rates')).status, 503);
});

test('/api/profile: shaxsiy taklif havolasi (bot nomi saqlangach) va hisob', async () => {
  const { api, h, hook } = await setup();
  assert.equal((await (await api(1, '/api/profile')).json()).invite, null);      // /setup hali ochilmagan
  await h.fetch(new Request(ORIGIN + '/setup'));
  const p = await (await api(1, '/api/profile')).json();
  assert.equal(p.invite.link, 'https://t.me/tejash_bot?start=r1');
  assert.match(p.invite.share, /^https:\/\/t\.me\/share\/url\?url=/);
  assert.equal(p.invite.count, 0);
  await hook({ update_id: 5, message: { message_id: 5, chat: { id: 7, type: 'private' }, from: { id: 7, first_name: 'Vali', language_code: 'uz' }, text: '/start r1' } });
  assert.equal((await (await api(1, '/api/profile')).json()).invite.count, 1);
});

test('/api/profile: ruxsatsizga taklif maqsadi (goal) ko‘rinadi, ruxsatlida 0', async () => {
  const { api, h } = await setup();
  await h.fetch(new Request(ORIGIN + '/setup'));
  assert.equal((await (await api(1, '/api/profile')).json()).invite.goal, 5);
  h.access.grant(1);
  assert.equal((await (await api(1, '/api/profile')).json()).invite.goal, 0);
});

test('/stats: so‘rovlar hisobi va ma’lumot saqlaganlar soni', async () => {
  const { api, hook, h, calls } = await setup({ gate: loadGate({ ...gateEnv, ADMIN_TG_ID: '900' }) });
  h.access.grant(1);
  await api(1, '/api/state', 'PUT', { state: emptyState(), rev: 0 });
  for (let i = 0; i < 3; i++) await api(1, '/api/state');
  const update = { update_id: 1, message: { message_id: 1, chat: { id: 900, type: 'private' }, from: { id: 900, first_name: 'A', language_code: 'uz' }, text: '/stats' } };
  assert.equal((await hook(update)).status, 200);
  const txt = calls.filter(c => c.method === 'sendMessage' && c.body.chat_id === 900).at(-1)!.body.text as string;
  assert.match(txt, /Ma’lumot saqlaganlar: 1/);
  assert.match(txt, /Bugungi so‘rovlar \(taxminan\): 5 \/ 100 000/);   // 4 ta API + 1 ta webhook
});
