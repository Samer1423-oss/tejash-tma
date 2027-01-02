import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createAccess, loadGate } from '../server/access.ts';
import { commandList, handleUpdate, type Ctx, type TgUpdate } from '../server/commands.ts';

const ADMIN = 1, USER = 100, OTHER = 200;
function setup(paywall = true, byUsername = false) {
  const calls: { method: string; body: any }[] = [];
  let failCopy = false;
  const ctx: Ctx = {
    call: async (method, body) => { calls.push({ method, body }); return { ok: !(failCopy && method === 'copyMessage') }; },
    access: createAccess(new DatabaseSync(':memory:'), { ttlDays: 7 }),
    gate: paywall ? loadGate({ CARD_NUMBER: '8600123412341234', CARD_HOLDER: 'Test Admin', PRICE_UZS: '50000', ...(byUsername ? { ADMIN_USERNAME: '@Boss_Admin' } : { ADMIN_TG_ID: String(ADMIN) }) }) : null,
    url: 'https://app.example', username: 'tejash_bot', ttlDays: 7,
  };
  let n = 0;
  const msg = (from: number, extra: object, code = 'uz', username = 'ali') => handleUpdate(ctx, { update_id: ++n, message: { message_id: n, chat: { id: from, type: 'private' }, from: { id: from, first_name: 'Ali', username, language_code: code }, ...extra } } as TgUpdate);
  const press = (from: number, data: string) => handleUpdate(ctx, { update_id: ++n, callback_query: { id: 'q' + n, from: { id: from }, data, message: { message_id: 77, chat: { id: from } } } });
  const sent = (to: number, from = 0) => calls.slice(from).filter(c => c.method === 'sendMessage' && c.body.chat_id === to).map(c => c.body as { text: string; reply_markup?: any });
  return { ctx, calls, msg, press, sent, failCopy: (v: boolean) => { failCopy = v; } };
}

test('/start: ruxsat yo‘q bo‘lsa to‘lov haqida, ilova tugmasi bilan', async () => {
  const { msg, sent } = setup();
  await msg(USER, { text: '/start' });
  const [intro, m] = sent(USER);                                     // birinchi marta: avval tanishtiruv
  assert.match(intro.text, /bazaviy oy/);
  assert.match(m.text, /\/pay/);
  assert.equal(m.reply_markup.inline_keyboard[0][0].web_app.url, 'https://app.example');
});

test('to‘lov o‘chiq bo‘lsa /start oddiy salom, /pay “talab qilinmaydi”', async () => {
  const { msg, sent } = setup(false);
  await msg(USER, { text: '/start' }); await msg(USER, { text: '/pay' });
  assert.match(sent(USER)[0].text, /bazaviy oy/);
  assert.match(sent(USER)[1].text, /xush kelibsiz/);
  assert.match(sent(USER)[2].text, /talab qilinmaydi/);
});

test('tanishtiruv faqat birinchi /start da; /about har doim', async () => {
  const { msg, sent } = setup();
  await msg(USER, { text: '/start' }); await msg(USER, { text: '/start' }); await msg(USER, { text: '/about' });
  const t = sent(USER).map(m => /bazaviy oy/.test(m.text));
  assert.deepEqual(t, [true, false, false, true]);
  assert.match(sent(USER).at(-1)!.text, /\/pay/);
});

test('/apps: har modul uchun deep link tugmasi; /open <id> bitta modulga; noma’lum id rad etiladi', async () => {
  const { msg, sent } = setup();
  await msg(USER, { text: '/apps' });
  const urls = sent(USER).at(-1)!.reply_markup.inline_keyboard.flat().map((b: any) => b.web_app.url);
  assert.deepEqual(urls, ['core', 'reserve', 'recurring', 'goals', 'export'].map(id => `https://app.example/?m=${id}`));
  await msg(USER, { text: '/open goals' });
  assert.equal(sent(USER).at(-1)!.reply_markup.inline_keyboard[0][0].web_app.url, 'https://app.example/?m=goals');
  await msg(USER, { text: '/open nope' });
  assert.match(sent(USER).at(-1)!.text, /\/apps/);
});

test('/lang: tanlov saqlanadi va keyingi javoblar shu tilda', async () => {
  const { msg, press, sent, calls, ctx } = setup();
  await msg(USER, { text: '/lang' });
  const kb = sent(USER)[0].reply_markup.inline_keyboard.flat().map((b: any) => b.callback_data);
  assert.deepEqual(kb, ['lang:uz', 'lang:uz-cyrl', 'lang:ru', 'lang:en']);
  await press(USER, 'lang:ru');
  assert.equal(ctx.access.profile(USER).lang, 'ru');
  assert.ok(calls.some(c => c.method === 'editMessageText' && /Язык изменён/.test(c.body.text)));
  await msg(USER, { text: '/help' });
  assert.match(sent(USER).at(-1)!.text, /учёт сбережений/);
  await press(USER, 'lang:uz-cyrl');
  await msg(USER, { text: '/help' });
  assert.match(sent(USER).at(-1)!.text, /Тежаш/);
  await press(USER, 'lang:xx');
  assert.equal(ctx.access.profile(USER).lang, 'uz-cyrl');
});

test('/theme: mavzu saqlanadi, noto‘g‘ri qiymat rad etiladi', async () => {
  const { msg, press, ctx } = setup();
  await msg(USER, { text: '/theme' });
  await press(USER, 'theme:gold');
  assert.equal(ctx.access.profile(USER).theme, 'gold');
  await press(USER, 'theme:pink');
  assert.equal(ctx.access.profile(USER).theme, 'gold');
});

test('chek → admin tugmalari → tasdiq → kod → ilova ochiladi', async () => {
  const { msg, press, sent, calls, ctx } = setup();
  await msg(USER, { photo: [{}] });
  const copy = calls.find(c => c.method === 'copyMessage')!;
  assert.equal(copy.body.chat_id, ADMIN);
  const btns = copy.body.reply_markup.inline_keyboard[0];
  assert.deepEqual(btns.map((b: any) => b.callback_data), ['pay:ok:1', 'pay:no:1']);
  assert.match(copy.body.caption, /ID: 100/);
  assert.match(sent(USER).at(-1)!.text, /Chek qabul qilindi/);
  await msg(USER, { photo: [{}] });                                  // ikkinchi chek: qayta yuborilmaydi
  assert.equal(calls.filter(c => c.method === 'copyMessage').length, 1);
  assert.match(sent(USER).at(-1)!.text, /tekshirilmoqda/);

  await press(USER, 'pay:ok:1');                                    // oddiy foydalanuvchi tasdiqlay olmaydi
  assert.equal(ctx.access.hasAccess(USER), false);
  assert.equal(calls.filter(c => c.method === 'sendMessage' && /Kirish kodingiz/.test(c.body.text)).length, 0);

  await press(ADMIN, 'pay:ok:1');
  const approved = sent(USER).at(-1)!;
  const code = /kodingiz: ([A-Z2-9]{8})/.exec(approved.text)![1];
  assert.ok(approved.reply_markup.inline_keyboard[0][0].web_app);
  await press(ADMIN, 'pay:ok:1');                                   // ikkinchi bosish kod bermaydi
  assert.equal(calls.filter(c => c.method === 'sendMessage' && /Kirish kodingiz/.test(c.body.text)).length, 1);

  await msg(OTHER, { text: `/code ${code}` });                     // boshqa odam ishlata olmaydi
  assert.match(sent(OTHER).at(-1)!.text, /noto‘g‘ri/);
  assert.equal(ctx.access.hasAccess(OTHER), false);
  await msg(USER, { text: code.toLowerCase() });                    // /code siz ham ishlaydi
  assert.match(sent(USER).at(-1)!.text, /Kod qabul qilindi/);
  assert.equal(ctx.access.hasAccess(USER), true);
  await msg(USER, { text: '/status' });
  assert.match(sent(USER).at(-1)!.text, /Ruxsat: bor/);
});

test('chek rad etilsa kod berilmaydi; admin botga yetib bormasa chek osilib qolmaydi', async () => {
  const { msg, press, sent, ctx, failCopy } = setup();
  failCopy(true);
  await msg(USER, { photo: [{}] });
  assert.match(sent(USER).at(-1)!.text, /yetkazib bo‘lmadi/);
  assert.equal(ctx.access.pendingPayment(USER), null);
  failCopy(false);
  await msg(USER, { photo: [{}] });
  await press(ADMIN, 'pay:no:2');
  assert.match(sent(USER).at(-1)!.text, /tasdiqlanmadi/);
  assert.equal(ctx.access.hasAccess(USER), false);
  await msg(USER, { document: { mime_type: 'application/zip' } });
  assert.match(sent(USER).at(-1)!.text, /rasm yoki PDF/);
});

test('/revoke va /grant faqat admin uchun', async () => {
  const { msg, sent, ctx } = setup();
  await msg(USER, { text: `/grant ${OTHER}` });
  assert.equal(ctx.access.hasAccess(OTHER), false);
  await msg(ADMIN, { text: `/grant ${OTHER}` });
  assert.equal(ctx.access.hasAccess(OTHER), true);
  await msg(ADMIN, { text: `/revoke ${OTHER}` });
  assert.equal(ctx.access.hasAccess(OTHER), false);
  assert.match(sent(ADMIN).at(-1)!.text, /Bekor qilindi: 1/);
});

test('buyruqlar ro‘yxati tilga va to‘lov holatiga qarab', () => {
  assert.deepEqual(commandList('ru', true).map(c => c.command), ['start', 'apps', 'about', 'pay', 'code', 'status', 'lang', 'theme', 'share', 'help']);
  assert.ok(!commandList('en', false).some(c => c.command === 'pay'));
  assert.equal(commandList('en', true)[0].description, 'Open the app');
});

test('ADMIN_USERNAME: admin birinchi /start da bog‘lanadi; oldin chek yuborib bo‘lmaydi; begona username bog‘lanmaydi', async () => {
  const { msg, press, sent, calls, ctx } = setup(true, true);
  assert.equal(ctx.gate!.adminId, 0);
  await msg(USER, { photo: [{}] });                                  // admin hali yo‘q
  assert.match(sent(USER).at(-1)!.text, /yetkazib bo‘lmadi/);
  assert.equal(ctx.access.pendingPayment(USER), null);
  await msg(OTHER, { text: '/start' }, 'uz', 'not_boss');
  assert.equal(ctx.gate!.adminId, 0);
  await msg(ADMIN, { text: '/start' }, 'uz', 'boss_admin');          // katta-kichik harf farq qilmaydi
  assert.equal(ctx.gate!.adminId, ADMIN);
  assert.equal(ctx.access.getSetting('admin_id'), String(ADMIN));
  assert.match(sent(ADMIN)[0].text, /admin sifatida ulandingiz/);
  await msg(OTHER, { text: '/start' }, 'uz', 'boss_admin');          // keyin boshqa odam bu nomni olsa ham admin o‘zgarmaydi
  assert.equal(ctx.gate!.adminId, ADMIN);
  await msg(USER, { photo: [{}] });
  assert.equal(calls.find(c => c.method === 'copyMessage')!.body.chat_id, ADMIN);
  await press(ADMIN, 'pay:ok:1');
  assert.match(sent(USER).at(-1)!.text, /Kirish kodingiz/);
});

test('taklif: /share shaxsiy havola beradi; yangi do‘st /start r<ID> bilan kirsa hisoblanadi va taklif qiluvchiga xabar boradi', async () => {
  const { msg, sent, ctx } = setup();
  await msg(USER, { text: '/share' });
  const s = sent(USER)[0];
  assert.match(s.text, /https:\/\/t\.me\/tejash_bot\?start=r100/);
  assert.match(s.reply_markup.inline_keyboard[0][0].url, /^https:\/\/t\.me\/share\/url\?url=/);
  await msg(OTHER, { text: `/start r${USER}` });                       // yangi foydalanuvchi, havola orqali
  assert.equal(ctx.access.referralCount(USER), 1);
  assert.match(sent(USER).at(-1)!.text, /qo‘shildi/);
  await msg(OTHER, { text: `/start r${USER}` });                       // qayta bosish hisoblanmaydi
  assert.equal(ctx.access.referralCount(USER), 1);
  await msg(USER, { text: '/status' });
  assert.match(sent(USER).at(-1)!.text, /taklif qilgan do‘stlar: 1/);
});
test('taklif: o‘zini yoki eski foydalanuvchini taklif qilib bo‘lmaydi, noto‘g‘ri ID e’tiborsiz', async () => {
  const { msg, ctx } = setup();
  await msg(USER, { text: `/start r${USER}` });                        // o‘zini
  await msg(300, { text: '/start' });                                   // 300 oldin yozgan (eski foydalanuvchi)
  await msg(300, { text: `/start r${USER}` });
  await msg(400, { text: '/start rabc' });
  await msg(401, { text: '/start r0' });
  assert.equal(ctx.access.referralCount(USER), 0);
});

test('5 ta do‘st taklif qilgan odamga ilova avtomatik bepul ochiladi', async () => {
  const { msg, sent, ctx } = setup();
  assert.equal(ctx.access.hasAccess(USER), false);
  await msg(USER, { text: '/start' });
  for (let i = 0; i < 4; i++) await msg(1000 + i, { text: `/start r${USER}` });
  assert.equal(ctx.access.hasAccess(USER), false);                       // 4 ta: hali yetmaydi
  assert.match(sent(USER).at(-1)!.text, /4\/5/);                         // progress ko‘rsatiladi
  await msg(1004, { text: `/start r${USER}` });                           // 5-chi
  assert.equal(ctx.access.hasAccess(USER), true);
  const last = sent(USER).at(-1)!;
  assert.match(last.text, /bepul ochildi/);
  assert.equal(last.reply_markup.inline_keyboard[0][0].web_app.url, 'https://app.example');
  await msg(1005, { text: `/start r${USER}` });                           // 6-chi: qayta xabar/grant yo‘q, faqat hisob
  assert.equal(ctx.access.referralCount(USER), 6);
});
test('taklif mukofoti: maqsad 0 bo‘lsa yoki to‘lov o‘chiq bo‘lsa ishlamaydi; /pay va /start da eslatma bor', async () => {
  const a = setup(); a.ctx.referralGoal = 0;
  for (let i = 0; i < 12; i++) await a.msg(2000 + i, { text: `/start r${USER}` });
  assert.equal(a.ctx.access.hasAccess(USER), false);
  const b = setup();
  await b.msg(USER, { text: '/pay' });
  assert.match(b.sent(USER)[0].text, /5 ta do‘st/g);
  await b.msg(OTHER, { text: '/start' });
  assert.match(b.sent(OTHER)[1].text, /5 ta do‘st/g);
  const free = setup(false);
  await free.msg(USER, { text: '/share' });
  assert.ok(!/bepul ochiladi/.test(free.sent(USER)[0].text));
});

test('/reset: faqat admin, tasdiqlash bilan; admin qoladi, boshqalar o‘chadi', async () => {
  const { msg, press, sent, ctx } = setup();
  let wiped = -1; ctx.wipeData = k => { wiped = k; };
  await msg(ADMIN, { text: '/start' }); await msg(USER, { text: '/start' }); await msg(OTHER, { text: '/start' });
  ctx.access.grant(USER);
  await msg(USER, { text: '/reset' });                                   // oddiy foydalanuvchi: hech narsa bo‘lmaydi
  assert.ok(!sent(USER).some(m => m.reply_markup?.inline_keyboard?.[0]?.[0]?.callback_data === 'wipe:yes'));
  await press(USER, 'wipe:yes');
  assert.equal(ctx.access.hasAccess(USER), true);
  await msg(ADMIN, { text: '/reset' });
  assert.match(sent(ADMIN).at(-1)!.text, /2 ta/);
  await press(ADMIN, 'wipe:no');
  assert.equal(ctx.access.known(USER), true);
  await press(ADMIN, 'wipe:yes');
  assert.equal(ctx.access.known(USER), false); assert.equal(ctx.access.known(OTHER), false); assert.equal(ctx.access.known(ADMIN), true);
  assert.equal(wiped, ADMIN);
});

test('/stats faqat admin uchun, raqamlar to‘g‘ri', async () => {
  const { msg, sent, press } = setup();
  await msg(USER, { text: '/stats' });
  assert.match(sent(USER)[0].text, /Tushunmadim/);                       // oddiy foydalanuvchiga statistika berilmaydi
  await msg(ADMIN, { text: '/start' });
  await msg(USER, { photo: [{}] });
  await msg(ADMIN, { text: '/stats' });
  const txt = sent(ADMIN).at(-1)!.text;
  assert.match(txt, /Foydalanuvchilar: 2/);
  assert.match(txt, /To‘lov kutilmoqda: 1/);
  void press;
});

test('/help: admin username va "Adminga yozish" tugmasi; to‘lov o‘chiq bo‘lsa yo‘q', async () => {
  const a = setup(true, true);
  await a.msg(USER, { text: '/help' });
  const h = a.sent(USER)[0];
  assert.match(h.text, /Talab va takliflar: @boss_admin/);
  assert.equal(h.reply_markup.inline_keyboard[0][0].url, 'https://t.me/boss_admin');
  const ru = setup(true, true);
  await ru.msg(USER, { text: '/help' }, 'ru');
  assert.match(ru.sent(USER)[0].text, /Пожелания и предложения: @boss_admin/);
  const free = setup(false);
  await free.msg(USER, { text: '/help' });
  assert.ok(!/@/.test(free.sent(USER)[0].text.split('\n').slice(-1)[0]) && !free.sent(USER)[0].reply_markup);
});
