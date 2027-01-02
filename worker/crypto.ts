// WebCrypto: Node 22 va Cloudflare Workers da bir xil ishlaydi.
const enc = new TextEncoder();
const dec = new TextDecoder();

const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], h => parseInt(h, 16));
export function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** DATA_KEY 64 hex bo‘lsa o‘sha, aks holda istalgan maxfiy qatordan SHA-256 orqali kalit. */
export async function importKey(secret: string): Promise<CryptoKey> {
  const raw = /^[0-9a-f]{64}$/i.test(secret) ? hexToBytes(secret) : new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(secret)));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
/** AES-256-GCM: base64([12 bayt IV][shifrlangan matn + tag]); AAD = foydalanuvchi ID. */
export async function seal(key: CryptoKey, userId: number, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(String(userId)) }, key, enc.encode(text)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv); out.set(ct, iv.length);
  return toBase64(out);
}
export async function open(key: CryptoKey, userId: number, b64: string): Promise<string> {
  const all = fromBase64(b64);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12), additionalData: enc.encode(String(userId)) }, key, all.subarray(12));
  return dec.decode(pt);
}
export async function webhookSecret(token: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`${token}:tejash-webhook`)));
  return [...d].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}
