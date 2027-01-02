import { z } from 'zod';
import { createAccess, type Gate, type SqliteLike } from '../server/access.ts';
import { commandList, goalOf, handleUpdate, inviteLink, shareUrl, type Call, type Ctx, type TgUpdate } from '../server/commands.ts';
import { exportFile } from '../src/shared/export.ts';
import { DEFAULT_LANG, LANG_IDS, THEME_IDS, t } from '../src/shared/i18n.ts';
import { reminders, today } from '../src/shared/logic.ts';
import { stateSchema } from '../src/shared/schema.ts';
import { parseCbu, type Rates } from '../src/shared/rates.ts';
import { verifyInitData } from './auth.ts';
import { importKey, open, seal, webhookSecret } from './crypto.ts';

export interface Deps {
  sql: SqliteLike;
  token: string;
  secret: string;                  // DATA_KEY
  gate: Gate | null;               // null: to‘lov o‘chiq
  call: Call;                      // Telegram Bot API
  sendDocument(chatId: number, name: string, mime: string, body: string): Promise<boolean>;
  referralGoal?: number;                       // nechta do'st taklif qilsa bepul (standart 5, 0 = o'chiq)
  fetchRates?: () => Promise<Rates | null>;   // Markaziy bank kursi (keshlanadi)
  ttlDays?: number;
  now?: () => number;
}
const RATES_TTL = 6 * 3_600_000;
const LIMIT_TZ = 'Asia/Tashkent';
const MAX_BODY = 1_000_000;        // Durable Object qatori 2 MB dan oshmasin
const profileSchema = z.object({ lang: z.enum(LANG_IDS).optional(), theme: z.enum(THEME_IDS).optional() });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const text = (status: number, body: string) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export async function createHandler(deps: Deps) {
  const { sql, token, gate, call } = deps;
  const now = deps.now ?? Date.now;
  const ttlDays = deps.ttlDays ?? 7;
  const key = await importKey(deps.secret);
  const hookSecret = await webhookSecret(token);
  sql.exec('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL, reminded TEXT)');
  const access = createAccess(sql, { ttlDays, now });
  if (gate && !gate.adminId) gate.adminId = Number(access.getSetting('admin_id')) || 0;   // ADMIN_USERNAME oldin bog‘langan bo‘lsa

  // Bugungi so'rovlar hisobi. Har so'rovga yozmaymiz (bepul tarifda yozuvlar ham cheklangan): xotirada sanaladi, har 25 tadan saqlanadi.
  const dayKey = () => new Date(now()).toLocaleDateString('en-CA', { timeZone: LIMIT_TZ });
  let hitDay = dayKey(), hits = 0, saved = 0;
  const stored = () => { const [d, n] = (access.getSetting('hits') ?? '').split(':'); return d === dayKey() ? Number(n) || 0 : 0; };
  const countHit = () => {
    const d = dayKey();
    if (d !== hitDay) { hitDay = d; hits = 0; saved = 0; }
    if (hits === 0) hits = stored();
    hits++;
    if (hits - saved >= 25) { saved = hits; access.setSetting('hits', `${d}:${hits}`); }
  };
  const allowed = (id: number) => !gate || id === gate.adminId || access.hasAccess(id);
  const ctxFor = (origin: string): Ctx => ({ call, access, gate, url: origin, username: access.getSetting('bot_username'), ttlDays, referralGoal: deps.referralGoal,
    wipeData: keep => { sql.prepare('DELETE FROM users WHERE id != ?').run(keep); },
    extraStats: () => ({ data: Number((sql.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n), requestsToday: Math.max(hits, stored()) }) });
  type Row = { data: string; rev: number };
  const getRow = (id: number) => sql.prepare('SELECT data, rev FROM users WHERE id = ?').get(id) as Row | undefined;
  const readState = async (id: number) => {
    const row = getRow(id);
    return row ? { state: JSON.parse(await open(key, id, row.data)), rev: row.rev } : { state: null, rev: 0 };
  };
  async function readBody(req: Request): Promise<any> {
    const raw = await req.text();
    if (raw.length > MAX_BODY) throw new RangeError('too large');
    return raw ? JSON.parse(raw) : {};
  }

  async function api(req: Request, path: string): Promise<Response> {
    const id = await verifyInitData((req.headers.get('authorization') ?? '').replace(/^tma /, ''), token, 86_400, now() / 1000);
    if (id === null) return json(401, { error: 'unauthorized' });
    const method = req.method;
    let body: any = {};
    if (method === 'POST' || method === 'PUT') {
      try { body = await readBody(req); } catch (e) { return json(e instanceof RangeError ? 413 : 400, { error: 'invalid' }); }
    }

    // Ruxsat bo‘lmasa ham ochiq: profil (til, mavzu, to‘lov ma’lumoti) va kod kiritish
    if (path === '/api/profile' && method === 'GET') {
      const p = access.profile(id), ok = allowed(id);
      const link = inviteLink(access.getSetting('bot_username'), id);
      return json(200, { lang: p.lang, theme: p.theme, access: ok, invite: link ? { link, share: shareUrl(link, t(p.lang ?? DEFAULT_LANG, 'bot.inviteText')), count: access.referralCount(id), goal: ok ? 0 : goalOf(ctxFor('')) } : null,
        gate: ok || !gate ? null : { price: gate.price, card: gate.card, holder: gate.holder, bot: access.getSetting('bot_username') } });
    }
    if (path === '/api/profile' && method === 'PUT') {
      const parsed = profileSchema.safeParse(body);
      if (!parsed.success) return json(400, { error: 'invalid' });
      access.setProfile(id, parsed.data);
      return json(200, { ok: true });
    }
    if (path === '/api/redeem' && method === 'POST') {
      if (!gate) return json(200, { ok: true });
      const result = access.redeem(id, String(body?.code ?? '').slice(0, 40));
      return result === 'ok' ? json(200, { ok: true }) : json(result === 'locked' ? 429 : 400, { error: result });
    }

    if (path === '/api/rates' && method === 'GET') {   // ochiq ma'lumot: to'lovsiz ham ko'rinadi
      const cached = JSON.parse(access.getSetting('rates') || 'null') as (Rates & { ts: number }) | null;
      if (cached && now() - cached.ts < RATES_TTL) return json(200, cached);
      const fresh = deps.fetchRates ? await deps.fetchRates().catch(() => null) : null;
      if (fresh) { access.setSetting('rates', JSON.stringify({ ...fresh, ts: now() })); return json(200, { ...fresh, ts: now() }); }
      return cached ? json(200, cached) : json(503, { error: 'rates' });   // manba ishlamasa eskisi
    }

    if (!allowed(id)) return json(403, { error: 'locked' });
    if (path === '/api/state' && method === 'GET') return json(200, await readState(id));
    if (path === '/api/state' && method === 'PUT') {
      const parsed = stateSchema.safeParse(body?.state);
      if (!parsed.success) return json(400, { error: 'invalid' });
      const rev = Number(body.rev);
      const blob = await seal(key, id, JSON.stringify(parsed.data));   // shifrlash (await) o‘qish-yozishdan oldin: ikkisi orasida await yo‘q
      if ((getRow(id)?.rev ?? 0) !== rev) return json(409, await readState(id));
      sql.prepare('INSERT INTO users (id, data, rev) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, rev = excluded.rev').run(id, blob, rev + 1);
      return json(200, { rev: rev + 1 });
    }
    if (path === '/api/state' && method === 'DELETE') {
      sql.prepare('DELETE FROM users WHERE id = ?').run(id);
      return json(200, { ok: true });
    }
    if (path === '/api/export' && method === 'POST') {
      const { state } = await readState(id);
      if (!state) return json(404, { error: 'empty' });
      const file = exportFile(state, body?.format === 'json' ? 'json' : 'csv');
      const ok = await deps.sendDocument(id, file.name, file.mime, file.body);
      return json(ok ? 200 : 502, { ok });
    }
    return json(404, { error: 'not_found' });
  }

  /** Webhook, menyu tugmasi va buyruqlarni sozlaydi (bir marta ochiladi: /setup). */
  async function setup(origin: string): Promise<string> {
    const out: string[] = [];
    const hook = await call('setWebhook', { url: `${origin}/telegram`, secret_token: hookSecret, allowed_updates: ['message', 'callback_query'] });
    out.push(`webhook: ${hook.ok ? 'ok' : JSON.stringify(hook)}`);
    await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Tejash', web_app: { url: origin } } });
    const paywall = gate !== null;
    await call('setMyCommands', { commands: commandList('uz', paywall) });
    await call('setMyCommands', { commands: commandList('ru', paywall), language_code: 'ru' });
    await call('setMyCommands', { commands: commandList('en', paywall), language_code: 'en' });
    const me = await call('getMe', {});
    const username = (me.result as { username?: string } | undefined)?.username;
    if (username) { access.setSetting('bot_username', username); out.push(`bot: @${username}`); }
    else out.push(`getMe: ${JSON.stringify(me)}`);
    access.setSetting('public_url', origin);
    out.push(`url: ${origin}`);
    out.push(!gate ? 'tolov: ochiq (hammaga bepul)'
      : `tolov: yoqilgan, admin: ${gate.adminId ? gate.adminId : `@${gate.adminUsername} (botga /start bosishi kerak)`}`);
    return out.join('\n');
  }

  /** Kunlik eslatmalar: Tashkent 19:00 da, har chaqiriqda ko‘pi bilan 25 foydalanuvchi. */
  async function cron(): Promise<void> {
    const at = new Date(now());
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', hourCycle: 'h23' }).format(at));
    const origin = access.getSetting('public_url');
    if (hour !== 19 || !origin) return;
    const date = today(at);
    const rows = sql.prepare('SELECT id FROM users WHERE reminded IS NULL OR reminded != ? LIMIT 25').all(date) as { id: number }[];
    for (const { id } of rows) {
      sql.prepare('UPDATE users SET reminded = ? WHERE id = ?').run(date, id);   // avval belgilanadi: qayta urinish va navbat tiqilmasligi uchun
      if (!allowed(id)) continue;
      try {
        const { state } = await readState(id);
        const lang = access.profile(id).lang ?? DEFAULT_LANG;
        const list = state ? reminders(state, date, lang) : [];
        if (!list.length) continue;
        await call('sendMessage', { chat_id: id, text: `${t(lang, 'rem.hello')}\n\n${list.join('\n')}`,
          reply_markup: { inline_keyboard: [[{ text: t(lang, 'bot.open'), web_app: { url: origin } }]] } });
      } catch (e) { console.error('Eslatma yuborilmadi', e); }
    }
  }

  async function fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), path = url.pathname;
    try {
      if (path.startsWith('/api/') || path === '/telegram') countHit();
      if (path === '/healthz') return text(200, 'ok');
      if (path === '/setup') return text(200, await setup(url.origin));
      if (path === '/telegram' && req.method === 'POST') {
        if (req.headers.get('x-telegram-bot-api-secret-token') !== hookSecret) return text(403, 'forbidden');
        try { await handleUpdate(ctxFor(url.origin), await req.json() as TgUpdate); } catch (e) { console.error('Yangilanish xatosi', e); }
        return text(200, 'ok');   // Telegram qayta yubormasligi uchun doim 200
      }
      if (path.startsWith('/api/')) return await api(req, path);
    } catch (e) {
      console.error(e);
      return json(500, { error: 'server' });
    }
    return text(404, 'not found');
  }
  return { fetch, cron, access };
}
export type Handler = Awaited<ReturnType<typeof createHandler>>;
