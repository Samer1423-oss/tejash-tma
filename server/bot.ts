import { DEFAULT_LANG, t } from '../src/shared/i18n.ts';
import { reminders, today } from '../src/shared/logic.ts';
import type { Access, Gate } from './access.ts';
import { commandList, handleUpdate, type Call, type Ctx, type TgUpdate } from './commands.ts';
import type { Db } from './db.ts';

export const tgCall = (token: string): Call => async (method, body) => {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  return await res.json() as { ok: boolean; result?: unknown };
};

export async function sendMessage(token: string, chatId: number, text: string, url: string, label = t(DEFAULT_LANG, 'bot.open')) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, reply_markup: { inline_keyboard: [[{ text: label, web_app: { url } }]] } }),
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

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Ishga tushganda: menyu tugmasi va buyruqlar (har til uchun) avtomatik sozlanadi. Bot username qaytadi. */
export async function setupBot(token: string, url: string, paywall: boolean): Promise<string | null> {
  const call = tgCall(token);
  try {
    await call('deleteWebhook', {});
    await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Tejash', web_app: { url } } });
    await call('setMyCommands', { commands: commandList('uz', paywall) });
    await call('setMyCommands', { commands: commandList('ru', paywall), language_code: 'ru' });
    await call('setMyCommands', { commands: commandList('en', paywall), language_code: 'en' });
    const me = await call('getMe', {});
    return (me.result as { username?: string } | undefined)?.username ?? null;
  } catch (e) { console.error('Botni sozlab bo‘lmadi', e); return null; }
}

/** Long polling: webhook va qo‘shimcha sozlama shart emas. */
export function startPolling(ctx: Ctx, token: string) {
  const call = tgCall(token);
  void (async () => {
    let offset = 0;
    for (;;) {
      try {
        const data = await call('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
        if (!data.ok) { await sleep(5000); continue; }   // masalan, eski nusxa hali ishlayotgan bo‘lsa (409)
        for (const u of (data.result ?? []) as TgUpdate[]) {
          offset = u.update_id + 1;
          await handleUpdate(ctx, u).catch(e => console.error('Yangilanishni qayta ishlab bo‘lmadi', e));
        }
      } catch { await sleep(5000); }
    }
  })();
}

/** Har kuni 19:00 (Toshkent) da, foydalanuvchiga kuniga ko‘pi bilan bitta xabar, o‘z tilida. */
export function startReminders(db: Db, access: Access, gate: Gate | null, token: string, url: string) {
  const tick = async () => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
    if (hour !== 19) return;
    const date = today();
    for (const user of db.all()) {
      if (user.reminded === date) continue;
      if (gate && user.id !== gate.adminId && !access.hasAccess(user.id)) continue;   // to‘lamaganlarga yuborilmaydi
      try {
        const lang = access.profile(user.id).lang ?? DEFAULT_LANG;
        const list = reminders(db.decrypt(user.id, user.data), date, lang);
        if (!list.length) continue;
        db.markReminded(user.id, date);
        await sendMessage(token, user.id, `${t(lang, 'rem.hello')}\n\n${list.join('\n')}`, url, t(lang, 'bot.open'));
        await sleep(50);
      } catch (e) { console.error('Eslatma yuborilmadi', e); }
    }
  };
  setInterval(tick, 10 * 60_000);
  void tick();
}
