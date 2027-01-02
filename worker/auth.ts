const enc = new TextEncoder();
const hmac = async (key: BufferSource, data: string) => {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
};

/** Telegram initData imzosini tekshiradi (server/auth.ts bilan bir xil qoidalar, WebCrypto'da). */
export async function verifyInitData(initData: string, botToken: string, maxAgeSec = 86_400, now = Date.now() / 1000): Promise<number | null> {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return null;
  params.delete('hash');
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = await hmac(enc.encode('WebAppData'), botToken);
  const expected = await hmac(secret, check);
  const given = Uint8Array.from(hash.match(/../g)!, h => parseInt(h, 16));
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ given[i];   // doimiy vaqtda solishtirish
  if (diff !== 0) return null;
  const authDate = Number(params.get('auth_date'));
  if (!authDate || now - authDate > maxAgeSec) return null;
  try {
    const id = JSON.parse(params.get('user') ?? '').id;
    return Number.isSafeInteger(id) ? id : null;
  } catch { return null; }
}
