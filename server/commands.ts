import { LANG_IDS, LANG_NAMES, THEME_IDS, isLang, isTheme, langFromTelegram, t, unitSum, type Key, type Lang } from '../src/shared/i18n.ts';
import { CATALOG, findApp, loc } from '../src/shared/appsCatalog.ts';
import { normalizeCode, type Access, type Gate } from './access.ts';

/** Telegram API chaqiruvi. Haqiqiy ishda fetch, testda soxta. */
export type Call = (method: string, body: unknown) => Promise<{ ok: boolean; result?: unknown }>;
export interface Ctx { call: Call; access: Access; gate: Gate | null; url: string; username: string | null; ttlDays: number; referralGoal?: number;
  /** Server qo'shimcha ko'rsatkichlari (ma'lumoti bor foydalanuvchilar, bugungi so'rovlar). */
  extraStats?: () => { data: number; requestsToday: number };
  /** Adminni qoldirib hamma foydalanuvchi ma'lumotini (ilova holati) o'chiradi. */
  wipeData?: (keepId: number) => void }
/** Necha do'st taklif qilgan odamga ilova bepul ochiladi (0 = o'chiq). */
export const goalOf = (ctx: Ctx) => ctx.gate ? (ctx.referralGoal ?? 5) : 0;

export interface TgUser { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string }
export interface TgMessage {
  message_id: number; chat: { id: number; type: string }; from?: TgUser;
  text?: string; photo?: unknown[]; document?: { mime_type?: string };
}
export interface TgCallback { id: string; from: TgUser; data?: string; message?: { message_id: number; chat: { id: number } } }
export interface TgUpdate { update_id: number; message?: TgMessage; callback_query?: TgCallback }

/** BotFather menyusidagi buyruqlar ro‘yxati (to‘lov o‘chiq bo‘lsa /pay va /code ko‘rsatilmaydi). */
export function commandList(lang: Lang, paywall: boolean) {
  const all = ['start', 'apps', 'about', 'pay', 'code', 'status', 'lang', 'theme', 'share', 'help'] as const;
  return all.filter(c => paywall || (c !== 'pay' && c !== 'code'))
    .map(c => ({ command: c, description: t(lang, `cmd.${c}` as Key) }));
}

const spaced = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const priceText = (g: Gate, lang: Lang) => `${spaced(g.price)} ${unitSum(lang)}`;
const fullName = (u: TgUser) => [u.first_name, u.last_name].filter(Boolean).join(' ') + (u.username ? ` @${u.username}` : '');

/** Shaxsiy taklif havolasi: t.me/bot?start=r<ID> va Telegram "ulashish" oynasi havolasi. */
export const inviteLink = (username: string | null, id: number) => username ? `https://t.me/${username}?start=r${id}` : null;
export const shareUrl = (link: string, text: string) => `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;

/** Ruxsat yo'qlarga: "do'st taklif qiling — bepul" eslatmasi. */
const promo = (ctx: Ctx, lang: Lang) => goalOf(ctx) > 0 ? '\n\n' + t(lang, 'bot.refPromo', { goal: goalOf(ctx) }) : '';
const isAdmin = (ctx: Ctx, id: number) => ctx.gate?.adminId === id;
const allowed = (ctx: Ctx, id: number) => !ctx.gate || isAdmin(ctx, id) || ctx.access.hasAccess(id);
const langOf = (ctx: Ctx, id: number, code?: string): Lang => ctx.access.profile(id).lang ?? langFromTelegram(code);

const send = (ctx: Ctx, chatId: number, text: string, extra: object = {}) =>
  ctx.call('sendMessage', { chat_id: chatId, text, disable_web_page_preview: true, ...extra });
/** Mini App manzili modulga to'g'ridan-to'g'ri ochiladigan deep link bilan: ?m=<modul id>. */
export const moduleUrl = (base: string, id: string) => `${base.replace(/\/$/, '')}/?m=${id}`;
const openApp = (ctx: Ctx, lang: Lang) => ({ reply_markup: { inline_keyboard: [[{ text: t(lang, 'bot.open'), web_app: { url: ctx.url } }]] } });

export async function handleUpdate(ctx: Ctx, update: TgUpdate): Promise<void> {
  if (update.callback_query) return handleCallback(ctx, update.callback_query);
  if (update.message) return handleMessage(ctx, update.message);
}

async function handleMessage(ctx: Ctx, m: TgMessage) {
  const from = m.from;
  if (!from || m.chat.type !== 'private') return;
  const fresh = !ctx.access.known(from.id);   // birinchi marta yozyaptimi (taklif shu holatda hisoblanadi)
  const lang = langOf(ctx, from.id, from.language_code);
  if (!ctx.access.profile(from.id).lang) ctx.access.setProfile(from.id, { lang });   // bot va ilova bir xil tilda bo‘lsin
  const chat = m.chat.id;
  // ADMIN_USERNAME berilgan bo‘lsa: shu username egasi botga birinchi yozganda admin ID bir marta bog‘lanadi va saqlanadi
  const g = ctx.gate;
  if (g && !g.adminId && g.adminUsername && from.username?.toLowerCase() === g.adminUsername) {
    g.adminId = from.id;
    ctx.access.setSetting('admin_id', String(from.id));
    await send(ctx, chat, t(lang, 'admin.bound'));
  }
  const text = (m.text ?? '').trim();

  // /start r<ID>: do'stning taklif havolasi orqali kirdi
  const ref = /^\/start(?:@\w+)?\s+r(\d{1,15})$/i.exec(text);
  if (ref && fresh && ctx.access.addReferral(from.id, Number(ref[1]))) {
    const by = Number(ref[1]);
    const bl = langOf(ctx, by), n = ctx.access.referralCount(by), goal = goalOf(ctx);
    if (goal > 0 && n >= goal && !allowed(ctx, by)) {   // maqsadga yetdi: ilova bepul ochiladi
      ctx.access.grant(by);
      await send(ctx, by, t(bl, 'bot.friendJoined', { name: from.first_name ?? '—' }) + '\n\n' + t(bl, 'bot.rewardUnlocked', { goal }), openApp(ctx, bl)).catch(() => {});
    } else {
      const progress = goal > 0 && !allowed(ctx, by) ? '\n' + t(bl, 'bot.friendProgress', { n, goal }) : '';
      await send(ctx, by, t(bl, 'bot.friendJoined', { name: from.first_name ?? '—' }) + progress).catch(() => {});
    }
  }

  // Birinchi marta kirganlarga qisqa tanishtiruv (keyin odatdagi salom xabari keladi)
  if (fresh && /^\/start(?:@\w+)?(?:\s|$)/i.test(text)) await send(ctx, chat, t(lang, 'bot.intro'));

  if (text.startsWith('/')) {
    const [head, ...rest] = text.split(/\s+/);
    return command(ctx, chat, from, lang, head.slice(1).split('@')[0].toLowerCase(), rest.join(' '));
  }
  if (m.photo || m.document) return receipt(ctx, m, from, lang);
  // Kodni /code siz yozib yuborish ham ishlaydi
  if (ctx.gate && !allowed(ctx, from.id) && /^[A-Za-z0-9\s-]{8,14}$/.test(text) && normalizeCode(text).length === 8) {
    return command(ctx, chat, from, lang, 'code', text);
  }
  return command(ctx, chat, from, lang, 'start', '');
}

async function command(ctx: Ctx, chat: number, from: TgUser, lang: Lang, cmd: string, arg: string) {
  const ok = allowed(ctx, from.id);
  switch (cmd) {
    case 'start':
      await send(ctx, chat, t(lang, ok ? 'bot.welcome' : 'bot.welcomeLocked') + (ok ? '' : promo(ctx, lang)), openApp(ctx, lang)); return;
    case 'apps': case 'open': {
      const id = arg.trim().toLowerCase();
      if (cmd === 'open' && id) {   // /open goals: bitta modulga to'g'ridan-to'g'ri tugma
        const app = findApp(id);
        if (!app) { await send(ctx, chat, t(lang, 'bot.appsUnknown')); return; }
        await send(ctx, chat, loc(app.name, lang), { reply_markup: { inline_keyboard: [[{ text: t(lang, 'bot.open'), web_app: { url: moduleUrl(ctx.url, app.id) } }]] } }); return;
      }
      await send(ctx, chat, t(lang, 'bot.apps'), { reply_markup: { inline_keyboard: CATALOG.map(a => [{ text: loc(a.name, lang), web_app: { url: moduleUrl(ctx.url, a.id) } }]) } }); return;
    }
    case 'about':
      await send(ctx, chat, t(lang, 'bot.about'), openApp(ctx, lang)); return;
    case 'help':
      const admin = ctx.gate?.adminUsername;   // ADMIN_USERNAME (kichik harfda saqlanadi, Telegram uchun baribir bir xil)
      await send(ctx, chat, t(lang, 'bot.help') + (admin ? t(lang, 'bot.helpContact', { admin: `@${admin}` }) : '') + (isAdmin(ctx, from.id) ? t(lang, 'bot.helpAdmin') : ''),
        admin ? { reply_markup: { inline_keyboard: [[{ text: t(lang, 'bot.writeAdmin'), url: `https://t.me/${admin}` }]] } } : {}); return;
    case 'share': {
      const link = inviteLink(ctx.username, from.id);
      if (!link) { await send(ctx, chat, t(lang, 'bot.shareNoLink')); return; }
      const n = ctx.access.referralCount(from.id);
      const goal = goalOf(ctx), left = goal > 0 && !ok;
      await send(ctx, chat, t(lang, 'bot.share', { link }) + (left ? '\n\n' + t(lang, 'bot.refPromo', { goal }) : '') + (n ? '\n\n' + t(lang, 'bot.invited', { n }) + (left ? ` (${n}/${goal})` : '') : ''),
        { reply_markup: { inline_keyboard: [[{ text: t(lang, 'bot.shareBtn'), url: shareUrl(link, t(lang, 'bot.inviteText')) }]] } }); return;
    }
    case 'pay': {
      if (!ctx.gate) { await send(ctx, chat, t(lang, 'bot.payFree')); return; }
      if (ok) { await send(ctx, chat, t(lang, 'bot.hasAccess')); return; }
      await send(ctx, chat, t(lang, 'bot.pay', { card: ctx.gate.card, holder: ctx.gate.holder || '—', price: priceText(ctx.gate, lang) }) + promo(ctx, lang)); return;
    }
    case 'code': {
      if (!ctx.gate) { await send(ctx, chat, t(lang, 'bot.payFree')); return; }
      if (!arg.trim()) { await send(ctx, chat, t(lang, 'bot.codeUsage')); return; }
      if (ok) { await send(ctx, chat, t(lang, 'bot.hasAccess'), openApp(ctx, lang)); return; }
      const r = ctx.access.redeem(from.id, arg);
      if (r === 'ok') await send(ctx, chat, t(lang, 'bot.codeOk'), openApp(ctx, lang));
      else await send(ctx, chat, t(lang, `gate.err.${r}` as Key));
      return;
    }
    case 'status': {
      const p = ctx.access.profile(from.id);
      const access = !ctx.gate ? 'status.free' : ok ? 'status.yes' : ctx.access.pendingPayment(from.id) ? 'status.pending' : 'status.no';
      const n = ctx.access.referralCount(from.id);
      await send(ctx, chat, t(lang, 'bot.status', { lang: LANG_NAMES[lang], theme: t(lang, `theme.${p.theme ?? 'auto'}` as Key), access: t(lang, access) }) + (n ? '\n' + t(lang, 'bot.invited', { n }) : '')); return;
    }
    case 'lang': {
      const rows = [[LANG_IDS[0], LANG_IDS[1]], [LANG_IDS[2], LANG_IDS[3]]].map(r => r.map(id => ({ text: LANG_NAMES[id], callback_data: `lang:${id}` })));
      await send(ctx, chat, t(lang, 'bot.langPick'), { reply_markup: { inline_keyboard: rows } }); return;
    }
    case 'theme': {
      const btn = (id: (typeof THEME_IDS)[number]) => ({ text: t(lang, `theme.${id}` as Key), callback_data: `theme:${id}` });
      await send(ctx, chat, t(lang, 'bot.themePick'), { reply_markup: { inline_keyboard: [[btn('auto')], [btn('light'), btn('dark')], [btn('emerald'), btn('gold')]] } }); return;
    }
    case 'stats': {
      if (!isAdmin(ctx, from.id)) { await send(ctx, chat, t(lang, 'bot.unknown')); return; }
      const st = ctx.access.stats(), ex = ctx.extraStats?.();
      await send(ctx, chat, t(lang, 'admin.stats', { users: st.users, access: st.withAccess, pending: st.pending, paid: st.paid, refs: st.referrals,
        data: ex ? ex.data : '—', req: ex ? ex.requestsToday : '—' })); return;
    }
    case 'reset': {
      if (!isAdmin(ctx, from.id)) { await send(ctx, chat, t(lang, 'bot.unknown')); return; }
      const st = ctx.access.stats();
      await send(ctx, chat, t(lang, 'admin.wipeAsk', { n: Math.max(0, st.users - 1) }), { reply_markup: { inline_keyboard: [[
        { text: t(lang, 'admin.wipeYes'), callback_data: 'wipe:yes' }, { text: t(lang, 'admin.wipeNo'), callback_data: 'wipe:no' }]] } }); return;
    }
    case 'revoke': case 'grant': {
      if (!isAdmin(ctx, from.id)) { await send(ctx, chat, t(lang, 'bot.unknown')); return; }
      if (!arg.trim() || (cmd === 'grant' && !/^\d+$/.test(arg.trim()))) { await send(ctx, chat, t(lang, 'admin.usage', { cmd: cmd === 'grant' ? '/grant 123456789' : '/revoke KOD | ID' })); return; }
      if (cmd === 'grant') { ctx.access.grant(Number(arg.trim())); await send(ctx, chat, t(lang, 'admin.granted', { id: arg.trim() })); }
      else await send(ctx, chat, t(lang, 'admin.revoked', { n: ctx.access.revoke(arg.trim()) }));
      return;
    }
    default:
      await send(ctx, chat, t(lang, 'bot.unknown'));
  }
}

/** Foydalanuvchi chek yubordi: adminga nusxa + "Tasdiqlash / Rad etish" tugmalari. */
async function receipt(ctx: Ctx, m: TgMessage, from: TgUser, lang: Lang) {
  const chat = m.chat.id, gate = ctx.gate;
  if (!gate) { await send(ctx, chat, t(lang, 'bot.payFree')); return; }
  if (allowed(ctx, from.id)) { await send(ctx, chat, t(lang, 'bot.hasAccess')); return; }
  if (!gate.adminId) { await send(ctx, chat, t(lang, 'bot.receiptFail')); return; }   // admin hali botga /start bosmagan
  if (m.document && !/^(image\/|application\/pdf)/.test(m.document.mime_type ?? '')) { await send(ctx, chat, t(lang, 'bot.receiptType')); return; }
  if (ctx.access.pendingPayment(from.id)) { await send(ctx, chat, t(lang, 'bot.receiptPending')); return; }

  const id = ctx.access.createPayment(from.id);
  const al = langOf(ctx, gate.adminId);
  const res = await ctx.call('copyMessage', {
    chat_id: gate.adminId, from_chat_id: chat, message_id: m.message_id,
    caption: t(al, 'admin.receipt', { id, name: fullName(from) || String(from.id), uid: from.id, price: priceText(gate, al) }),
    reply_markup: { inline_keyboard: [[
      { text: t(al, 'admin.ok'), callback_data: `pay:ok:${id}` },
      { text: t(al, 'admin.no'), callback_data: `pay:no:${id}` },
    ]] },
  }).catch(() => ({ ok: false }));
  if (!res.ok) {   // admin botni boshlamagan yoki xato: chek "osilib" qolmasin
    ctx.access.failPayment(id);
    await send(ctx, chat, t(lang, 'bot.receiptFail'));
    return;
  }
  await send(ctx, chat, t(lang, 'bot.receiptSent'));
}

async function handleCallback(ctx: Ctx, q: TgCallback) {
  const data = q.data ?? '', from = q.from, msg = q.message;
  const lang = langOf(ctx, from.id, from.language_code);
  const answer = (text?: string) => ctx.call('answerCallbackQuery', { callback_query_id: q.id, ...(text ? { text } : {}) });
  const edit = (text: string) => msg && ctx.call('editMessageText', { chat_id: msg.chat.id, message_id: msg.message_id, text });

  if (data.startsWith('lang:')) {
    const v = data.slice(5);
    if (!isLang(v)) { await answer(); return; }
    ctx.access.setProfile(from.id, { lang: v });
    await answer(); await edit(t(v, 'bot.langSet')); return;
  }
  if (data.startsWith('theme:')) {
    const v = data.slice(6);
    if (!isTheme(v)) { await answer(); return; }
    ctx.access.setProfile(from.id, { theme: v });
    await answer(); await edit(t(lang, 'bot.themeSet')); return;
  }
  if (data.startsWith('wipe:')) {
    if (!ctx.gate || from.id !== ctx.gate.adminId) { await answer(t(lang, 'admin.denied')); return; }
    if (data === 'wipe:yes') {
      const n = ctx.access.wipeUsers(from.id); ctx.wipeData?.(from.id);
      await answer(); await edit(t(lang, 'admin.wipeDone', { n }));
    } else { await answer(); await edit(t(lang, 'admin.wipeCancel')); }
    return;
  }
  const pay = /^pay:(ok|no):(\d+)$/.exec(data);
  if (pay) {
    const gate = ctx.gate;
    if (!gate || from.id !== gate.adminId) { await answer(t(lang, 'admin.denied')); return; }
    const id = Number(pay[2]);
    const mark = (text: string) => msg && ctx.call('editMessageReplyMarkup', {
      chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [[{ text, callback_data: 'noop' }]] },
    });
    if (pay[1] === 'ok') {
      const r = ctx.access.approvePayment(id);
      if (!r) { await answer(t(lang, 'admin.already')); return; }
      const ul = langOf(ctx, r.userId);
      await send(ctx, r.userId, t(ul, 'bot.approved', { code: r.code, days: ctx.ttlDays }), openApp(ctx, ul)).catch(() => undefined);
      await mark(t(lang, 'admin.approved', { id, code: r.code }));
    } else {
      const userId = ctx.access.rejectPayment(id);
      if (userId === null) { await answer(t(lang, 'admin.already')); return; }
      await send(ctx, userId, t(langOf(ctx, userId), 'bot.rejected')).catch(() => undefined);
      await mark(t(lang, 'admin.rejected', { id }));
    }
    await answer(); return;
  }
  await answer();   // noop va boshqalar
}
