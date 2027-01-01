import { reminders, today } from '../src/shared/logic.ts';
import type { Db } from './db.ts';

export async function sendMessage(token: string, chatId: number, text: string, url: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, reply_markup: { inline_keyboard: [[{ text: 'Ilovani ochish', web_app: { url } }]] } }),
  });
  return res.ok;
}
export async function sendDocument(token: string, chatId: number, name: string, mime: string, body: string) {
  const form = new FormData();
  form.set('chat_id', String(chatId));
  form.set('document', new Blob([body], { type: mime }), name);
  const res = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method: 'POST', body: form });
  return res.ok;
}
/** Har kuni 19:00 (Toshkent) da, foydalanuvchiga kuniga ko‘pi bilan bitta xabar. */
export function startReminders(db: Db, token: string, url: string) {
  const tick = async () => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
    if (hour !== 19) return;
    const date = today();
    for (const user of db.all()) {
      if (user.reminded === date) continue;
      try {
        const list = reminders(db.decrypt(user.id, user.data), date);
        if (!list.length) continue;
        db.markReminded(user.id, date);
        await sendMessage(token, user.id, `Assalomu alaykum!\n\n${list.join('\n')}`, url);
        await new Promise(r => setTimeout(r, 50));
      } catch (e) { console.error('Eslatma yuborilmadi', e); }
    }
  };
  setInterval(tick, 10 * 60_000);
  void tick();
}

// ---- Bot: /start, /help, /share, menyu tugmasi va long polling (webhook kerak emas) ----
const call = (token: string, method: string, body: unknown) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Ishga tushganda: menyu tugmasi va buyruqlarni avtomatik sozlaydi (BotFather'da qo‘lda shart emas). */
export async function setupBot(token: string, url: string): Promise<string | null> {
  let username: string | null = null;
  try {
    await call(token, 'deleteWebhook', {});
    await call(token, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Tejash', web_app: { url } } });
    await call(token, 'setMyCommands', { commands: [
      { command: 'start', description: 'Ilovani ochish' },
      { command: 'share', description: 'Do‘stlarga ulashish' },
      { command: 'help', description: 'Yordam' },
    ] });
    const me = await (await call(token, 'getMe', {})).json() as { result?: { username?: string } };
    username = me.result?.username ?? null;
  } catch (e) { console.error('Botni sozlab bo‘lmadi', e); }
  return username;
}

export function startPolling(token: string, url: string, username: string | null) {
  const link = username ? `https://t.me/${username}` : null;
  const reply = (chatId: number, text: string, button = true) => call(token, 'sendMessage', {
    chat_id: chatId, text, disable_web_page_preview: true,
    ...(button ? { reply_markup: { inline_keyboard: [[{ text: 'Ilovani ochish', web_app: { url } }]] } } : {}),
  });
  const handle = async (chatId: number, text: string) => {
    const cmd = text.split(/[\s@]/)[0];
    if (cmd === '/share') {
      await reply(chatId, link
        ? `Do‘stlaringizga shu havolani yuboring:\n${link}\n\nHar kimning ma’lumoti alohida va faqat o‘zida ko‘rinadi.`
        : 'Botning havolasini @BotFather orqali bilib oling va do‘stlaringizga yuboring.', false);
    } else if (cmd === '/help') {
      await reply(chatId, 'Tejash — o‘zgaruvchan daromadda tejashni yuritish.\n\n• Kirim va chiqimlarni yozing\n• Maqsadlar belgilang\n• Har kuni 19:00 da eslatma keladi\n\n/share — do‘stlarga ulashish');
    } else {
      await reply(chatId, 'Assalomu alaykum! Tejash ilovasiga xush kelibsiz.\nPastdagi tugma orqali oching.');
    }
  };
  void (async () => {
    let offset = 0;
    for (;;) {
      try {
        const res = await call(token, 'getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
        const data = await res.json() as { ok: boolean; result?: { update_id: number; message?: { chat: { id: number; type: string }; text?: string } }[] };
        if (!data.ok) { await sleep(5000); continue; }   // masalan, eski nusxa hali ishlayotgan bo‘lsa (409)
        for (const u of data.result ?? []) {
          offset = u.update_id + 1;
          const m = u.message;
          if (m?.chat.type === 'private') await handle(m.chat.id, m.text ?? '').catch(e => console.error(e));
        }
      } catch { await sleep(5000); }
    }
  })();
}
