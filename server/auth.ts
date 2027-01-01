import { createHmac, timingSafeEqual } from 'node:crypto';

/** Telegram initData imzosini tekshiradi. Haqiqiy bo‘lsa foydalanuvchi ID qaytaradi. */
export function verifyInitData(initData: string, botToken: string, maxAgeSec = 86_400, now = Date.now() / 1000): number | null {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(check).digest();
  const given = Buffer.from(hash, 'hex');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const authDate = Number(params.get('auth_date'));
  if (!authDate || now - authDate > maxAgeSec) return null;
  try {
    const id = JSON.parse(params.get('user') ?? '').id;
    return Number.isSafeInteger(id) ? id : null;
  } catch { return null; }
}
