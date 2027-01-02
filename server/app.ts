import express from 'express';
import { z } from 'zod';
import { LANG_IDS, THEME_IDS } from '../src/shared/i18n.ts';
import { exportFile } from '../src/shared/export.ts';
import { stateSchema } from '../src/shared/schema.ts';
import { createAccess, type Access, type Gate } from './access.ts';
import { verifyInitData } from './auth.ts';
import { sendDocument } from './bot.ts';
import type { Db } from './db.ts';

export interface AppOptions {
  gate?: Gate | null;          // null/undefined: to‘lov o‘chiq, ilova hammaga ochiq
  access?: Access;
  username?: () => string | null;
}
const profileSchema = z.object({ lang: z.enum(LANG_IDS).optional(), theme: z.enum(THEME_IDS).optional() });

export function createApp(db: Db, token: string, opts: AppOptions = {}) {
  const gate = opts.gate ?? null;
  const access = opts.access ?? createAccess(db.sqlite);
  const allowed = (id: number) => !gate || id === gate.adminId || access.hasAccess(id);
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.use('/api', (req, res, next) => {
    const id = verifyInitData((req.headers.authorization ?? '').replace(/^tma /, ''), token);
    if (id === null) { res.status(401).json({ error: 'unauthorized' }); return; }
    res.locals.userId = id;   // ID faqat tekshirilgan imzodan olinadi
    next();
  });

  // Ruxsat bo‘lmasa ham ochiq: profil (til, mavzu, to‘lov ma’lumoti) va kod kiritish
  app.get('/api/profile', (_req, res) => {
    const id: number = res.locals.userId, p = access.profile(id), ok = allowed(id);
    res.json({ lang: p.lang, theme: p.theme, access: ok,
      gate: ok || !gate ? null : { price: gate.price, card: gate.card, holder: gate.holder, bot: opts.username?.() ?? null } });
  });
  app.put('/api/profile', (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'invalid' }); return; }
    access.setProfile(res.locals.userId, parsed.data);
    res.json({ ok: true });
  });
  app.post('/api/redeem', (req, res) => {
    if (!gate) { res.json({ ok: true }); return; }
    const result = access.redeem(res.locals.userId, String(req.body?.code ?? '').slice(0, 40));
    if (result === 'ok') { res.json({ ok: true }); return; }
    res.status(result === 'locked' ? 429 : 400).json({ error: result });
  });

  // Bundan keyingi hamma narsa faqat ruxsati borlar uchun
  app.use('/api', (_req, res, next) => {
    if (allowed(res.locals.userId)) next(); else res.status(403).json({ error: 'locked' });
  });

  app.get('/api/state', (_req, res) => { res.json(db.get(res.locals.userId)); });
  app.put('/api/state', (req, res) => {
    const parsed = stateSchema.safeParse(req.body?.state);
    if (!parsed.success) { res.status(400).json({ error: 'invalid' }); return; }
    const rev = db.put(res.locals.userId, parsed.data, Number(req.body.rev));
    if (rev === null) { res.status(409).json(db.get(res.locals.userId)); return; }
    res.json({ rev });
  });
  app.delete('/api/state', (_req, res) => { db.remove(res.locals.userId); res.json({ ok: true }); });
  app.post('/api/export', async (req, res) => {
    const { state } = db.get(res.locals.userId);
    if (!state) { res.status(404).json({ error: 'empty' }); return; }
    const file = exportFile(state, req.body?.format === 'json' ? 'json' : 'csv');
    const ok = await sendDocument(token, res.locals.userId, file.name, file.mime, file.body);
    res.status(ok ? 200 : 502).json({ ok });
  });
  return app;
}
