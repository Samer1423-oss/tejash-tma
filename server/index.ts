import { createHash } from 'node:crypto';
import express from 'express';
import { createAccess, loadGate } from './access.ts';
import { createApp } from './app.ts';
import { setupBot, startPolling, startReminders, tgCall } from './bot.ts';
import { openDb } from './db.ts';

const { BOT_TOKEN, DATA_KEY, PORT = '3000', DB_PATH = './data.db', RENDER_EXTERNAL_URL, KEEP_ALIVE, CODE_TTL_DAYS = '7' } = process.env;
const WEBAPP_URL = process.env.WEBAPP_URL || RENDER_EXTERNAL_URL;   // Renderda o‘zi aniqlanadi
if (!BOT_TOKEN || !DATA_KEY || !WEBAPP_URL) throw new Error('BOT_TOKEN, DATA_KEY va WEBAPP_URL (yoki Renderda avtomatik) bo‘lishi shart');

// DATA_KEY 64 hex bo‘lsa o‘shani ishlatadi, aks holda istalgan maxfiy qatordan kalit hosil qiladi
const key = /^[0-9a-f]{64}$/i.test(DATA_KEY) ? DATA_KEY : createHash('sha256').update(DATA_KEY).digest('hex');

// To‘lov: CARD_NUMBER, PRICE_UZS va ADMIN_TG_ID berilsa yoqiladi, aks holda ilova hammaga ochiq
const gate = loadGate(process.env);
const ttlDays = Math.max(1, Number(CODE_TTL_DAYS) || 7);

const db = openDb(DB_PATH, key);
const access = createAccess(db.sqlite, { ttlDays });
if (gate && !gate.adminId) gate.adminId = Number(access.getSetting('admin_id')) || 0;   // ADMIN_USERNAME oldin bog‘langan bo‘lsa
if (gate && !gate.adminId) console.log(`Admin hali aniqlanmagan: @${gate.adminUsername} botga /start bosishi kerak`);
let username: string | null = null;
const app = createApp(db, BOT_TOKEN, { gate, access, username: () => username });
app.get('/healthz', (_req, res) => { res.type('text').send('ok'); });
app.use(express.static('dist'));
startReminders(db, access, gate, BOT_TOKEN, WEBAPP_URL);
app.listen(Number(PORT), () => console.log(`Server: http://localhost:${PORT}  (to‘lov: ${gate ? 'yoqilgan' : 'o‘chiq'})`));

void setupBot(BOT_TOKEN, WEBAPP_URL, gate !== null).then(name => {
  username = name;
  startPolling({ call: tgCall(BOT_TOKEN), access, gate, url: WEBAPP_URL, username, ttlDays }, BOT_TOKEN);
});

// Bepul Render tarifida 15 daqiqa jim tursa server uxlaydi. KEEP_ALIVE=1 bo‘lsa o‘zini tirik ushlab turadi.
if (KEEP_ALIVE === '1' && RENDER_EXTERNAL_URL) {
  setInterval(() => { fetch(`${RENDER_EXTERNAL_URL}/healthz`).catch(() => {}); }, 10 * 60_000);
}
