import express from 'express';
import { exportFile } from '../src/shared/export.ts';
import { stateSchema } from '../src/shared/schema.ts';
import { verifyInitData } from './auth.ts';
import { sendDocument } from './bot.ts';
import type { Db } from './db.ts';

export function createApp(db: Db, token: string) {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.use('/api', (req, res, next) => {
    const id = verifyInitData((req.headers.authorization ?? '').replace(/^tma /, ''), token);
    if (id === null) { res.status(401).json({ error: 'unauthorized' }); return; }
    res.locals.userId = id;   // ID faqat tekshirilgan imzodan olinadi
    next();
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
