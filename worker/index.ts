// Cloudflare Workers kirish nuqtasi. Barcha ma’lumot bitta SQLite-li Durable Object'da saqlanadi
// (bepul tarifda ishlaydi, alohida baza yaratish shart emas).
import { DurableObject } from 'cloudflare:workers';
import { loadGate, type SqliteLike } from '../server/access.ts';
import type { Call } from '../server/commands.ts';
import { parseCbu } from '../src/shared/rates.ts';
import { createHandler, type Handler } from './app.ts';

interface Env {
  TEJASH: any;
  BOT_TOKEN: string; DATA_KEY: string;
  PRICE_UZS?: string; REFERRAL_GOAL?: string; CARD_NUMBER?: string; CARD_HOLDER?: string; ADMIN_USERNAME?: string; ADMIN_TG_ID?: string; CODE_TTL_DAYS?: string;
}

const tgCall = (token: string): Call => async (method, body) => {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  return await res.json() as { ok: boolean; result?: unknown };
};

/** Durable Object SQL'ni better-sqlite3 ga o‘xshash (sinxron) interfeysga o‘giradi. */
function wrapSql(sql: any): SqliteLike {
  return {
    exec(q: string) { sql.exec(q).toArray(); },
    prepare(q: string) {
      return {
        run(...a: unknown[]) { const c = sql.exec(q, ...a); c.toArray(); return { changes: c.rowsWritten as number, lastInsertRowid: 0 }; },
        get(...a: unknown[]) { return sql.exec(q, ...a).toArray()[0]; },
        all(...a: unknown[]) { return sql.exec(q, ...a).toArray(); },
      };
    },
  };
}

export class Tejash extends DurableObject<Env> {
  private handler: Promise<Handler>;
  constructor(ctx: any, env: Env) {
    super(ctx, env);
    this.handler = createHandler({
      sql: wrapSql(ctx.storage.sql), token: env.BOT_TOKEN, secret: env.DATA_KEY,
      gate: loadGate({ PRICE_UZS: env.PRICE_UZS ?? '10000', CARD_NUMBER: env.CARD_NUMBER, CARD_HOLDER: env.CARD_HOLDER, ADMIN_USERNAME: env.ADMIN_USERNAME, ADMIN_TG_ID: env.ADMIN_TG_ID }),
      call: tgCall(env.BOT_TOKEN),
      sendDocument: async (chatId, name, mime, body) => {
        const form = new FormData();
        form.set('chat_id', String(chatId));
        form.set('document', new Blob([body], { type: mime }), name);
        return (await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, { method: 'POST', body: form })).ok;
      },
      fetchRates: async () => {
        const res = await fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/', { signal: AbortSignal.timeout(5000), headers: { accept: 'application/json' } });
        return res.ok ? parseCbu(await res.json()) : null;
      },
      referralGoal: env.REFERRAL_GOAL === undefined || env.REFERRAL_GOAL === '' ? 10 : Math.max(0, Math.floor(Number(env.REFERRAL_GOAL)) || 0),
      ttlDays: Math.max(1, Number(env.CODE_TTL_DAYS) || 7),
    });
  }
  async fetch(req: Request) { return (await this.handler).fetch(req); }
  async cron() { await (await this.handler).cron(); }
}

const room = (env: Env) => env.TEJASH.get(env.TEJASH.idFromName('main'));
export default {
  // Statik fayllar (ilova) Cloudflare tomonidan beriladi; bu yerga faqat /api, /telegram, /setup, /healthz keladi
  fetch: (req: Request, env: Env) => room(env).fetch(req),
  scheduled: (_e: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) => { ctx.waitUntil(room(env).cron()); },
};
