import { createHash } from 'node:crypto';
import express from 'express';
import { createApp } from './app.ts';
import { setupBot, startPolling, startReminders } from './bot.ts';
import { openDb } from './db.ts';

const { BOT_TOKEN, DATA_KEY, PORT = '3000', DB_PATH = './data.db', RENDER_EXTERNAL_URL, KEEP_ALIVE } = process.env;
const WEBAPP_URL = process.env.WEBAPP_URL || RENDER_EXTERNAL_URL;   // Renderda o‘zi aniqlanadi
if (!BOT_TOKEN || !DATA_KEY || !WEBAPP_URL) throw new Error('BOT_TOKEN, DATA_KEY va WEBAPP_URL (yoki Renderda avtomatik) bo‘lishi shart');

// DATA_KEY 64 hex bo‘lsa o‘shani ishlatadi, aks holda istalgan maxfiy qatordan kalit hosil qiladi
const key = /^[0-9a-f]{64}$/i.test(DATA_KEY) ? DATA_KEY : createHash('sha256').update(DATA_KEY).digest('hex');

const db = openDb(DB_PATH, key);
const app = createApp(db, BOT_TOKEN);
app.get('/healthz', (_req, res) => { res.type('text').send('ok'); });
app.use(express.static('dist'));
startReminders(db, BOT_TOKEN, WEBAPP_URL);
app.listen(Number(PORT), () => console.log(`Server: http://localhost:${PORT}`));

void setupBot(BOT_TOKEN, WEBAPP_URL).then(username => startPolling(BOT_TOKEN, WEBAPP_URL, username));

// Bepul Render tarifida 15 daqiqa jim tursa server uxlaydi. KEEP_ALIVE=1 bo‘lsa o‘zini tirik ushlab turadi.
if (KEEP_ALIVE === '1' && RENDER_EXTERNAL_URL) {
  setInterval(() => { fetch(`${RENDER_EXTERNAL_URL}/healthz`).catch(() => {}); }, 10 * 60_000);
}
