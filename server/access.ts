import { isLang, isTheme, type Lang, type Theme } from '../src/shared/i18n.ts';

/** better-sqlite3 va node:sqlite ikkalasiga mos minimal interfeys. */
export interface SqliteLike {
  exec(sql: string): unknown;
  prepare(sql: string): {
    run(...args: any[]): { changes: number | bigint; lastInsertRowid: number | bigint };
    get(...args: any[]): unknown;
    all(...args: any[]): unknown[];
  };
}

export type CodeStatus = 'unused' | 'used' | 'expired' | 'revoked';
export type RedeemResult = 'ok' | 'invalid' | 'expired' | 'used' | 'revoked' | 'locked';

/** Pullik kirish sozlamasi. Karta, narx va admin (ADMIN_TG_ID yoki ADMIN_USERNAME) berilsa yoqiladi, aks holda ilova hammaga ochiq. */
export interface Gate { price: number; card: string; holder: string; adminId: number; adminUsername: string }
export function loadGate(env: Record<string, string | undefined>): Gate | null {
  const price = Number(env.PRICE_UZS);
  const card = (env.CARD_NUMBER ?? '').trim();
  const idNum = Number(env.ADMIN_TG_ID);
  const adminId = Number.isSafeInteger(idNum) && idNum > 0 ? idNum : 0;   // 0: hali aniqlanmagan
  const adminUsername = (env.ADMIN_USERNAME ?? '').trim().replace(/^@/, '').toLowerCase();
  if (!card || !Number.isFinite(price) || price <= 0) return null;
  if (!adminId && !/^[a-z0-9_]{4,32}$/.test(adminUsername)) return null;
  const digits = card.replace(/\s/g, '');
  return { price: Math.round(price), card: /^\d{12,19}$/.test(digits) ? digits.replace(/(.{4})/g, '$1 ').trim() : card,
    holder: (env.CARD_HOLDER ?? '').trim(), adminId, adminUsername };
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 0/O, 1/I chalkashmasin
const CODE_LEN = 8;
const MAX_FAILS = 8, FAIL_WINDOW_MS = 60 * 60_000;

export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[\s-]/g, '');

export function createAccess(db: SqliteLike, opts: { ttlDays?: number; now?: () => number } = {}) {
  const ttlDays = opts.ttlDays ?? 7;
  const now = opts.now ?? Date.now;
  for (const q of [
    'CREATE TABLE IF NOT EXISTS profiles (id INTEGER PRIMARY KEY, lang TEXT, theme TEXT, access INTEGER NOT NULL DEFAULT 0, granted_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, decided_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS codes (code TEXT PRIMARY KEY, user_id INTEGER NOT NULL, status TEXT NOT NULL, payment_id INTEGER, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS referrals (user_id INTEGER PRIMARY KEY, by_id INTEGER NOT NULL, created_at INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS codes_user ON codes (user_id)',
    'CREATE INDEX IF NOT EXISTS payments_user ON payments (user_id, status)',
  ]) db.exec(q);   // har biri alohida: Durable Object SQL ham shuni qabul qiladi
  const fails = new Map<number, { count: number; reset: number }>();

  type ProfileRow = { lang: string | null; theme: string | null; access: number };
  const profileRow = (id: number) => db.prepare('SELECT lang, theme, access FROM profiles WHERE id = ?').get(id) as ProfileRow | undefined;
  const ensure = (id: number) => { db.prepare('INSERT OR IGNORE INTO profiles (id) VALUES (?)').run(id); };
  const grant = (id: number) => { ensure(id); db.prepare('UPDATE profiles SET access = 1, granted_at = ? WHERE id = ?').run(now(), id); };

  function newCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LEN));
    let code = '';
    for (const b of bytes) code += ALPHABET[b & 31];   // alifbo 32 ta belgi: tanlov tekis taqsimlanadi
    return code;
  }

  return {
    profile(id: number): { lang: Lang | null; theme: Theme | null; access: boolean } {
      const r = profileRow(id), lang = r?.lang, theme = r?.theme;
      return { lang: isLang(lang) ? lang : null, theme: isTheme(theme) ? theme : null, access: r?.access === 1 };
    },
    setProfile(id: number, patch: { lang?: Lang; theme?: Theme }) {
      ensure(id);
      db.prepare('UPDATE profiles SET lang = COALESCE(?, lang), theme = COALESCE(?, theme) WHERE id = ?').run(patch.lang ?? null, patch.theme ?? null, id);
    },
    hasAccess: (id: number) => profileRow(id)?.access === 1,
    /** Adminni qoldirib hamma foydalanuvchini (profil, to'lov, kod, taklif) o'chiradi. Qaytadi: o'chirilgan profillar soni. */
    wipeUsers(keepId: number): number {
      const n = Number((db.prepare('SELECT COUNT(*) AS n FROM profiles WHERE id != ?').get(keepId) as { n: number }).n);
      db.prepare('DELETE FROM profiles WHERE id != ?').run(keepId);
      db.prepare('DELETE FROM payments WHERE user_id != ?').run(keepId);
      db.prepare('DELETE FROM codes WHERE user_id != ?').run(keepId);
      db.prepare('DELETE FROM referrals WHERE user_id != ? AND by_id != ?').run(keepId, keepId);
      db.prepare('DELETE FROM referrals WHERE user_id != ?').run(keepId);
      return n;
    },
    /** Foydalanuvchi botga avval yozganmi (profili bormi)? Taklif faqat yangi foydalanuvchi uchun hisoblanadi. */
    known: (id: number) => profileRow(id) !== undefined,
    /** Do'st taklifi: har foydalanuvchi faqat bitta taklif qiluvchiga biriktiriladi, o'zini taklif qila olmaydi. */
    addReferral(userId: number, byId: number): boolean {
      if (userId === byId || !(byId > 0)) return false;
      return Number(db.prepare('INSERT OR IGNORE INTO referrals (user_id, by_id, created_at) VALUES (?, ?, ?)').run(userId, byId, now()).changes) > 0;
    },
    /** Admin uchun umumiy ko'rsatkichlar. */
    stats() {
      const n = (q: string) => Number((db.prepare(q).get() as { n: number }).n);
      return {
        users: n('SELECT COUNT(*) AS n FROM profiles'),
        withAccess: n('SELECT COUNT(*) AS n FROM profiles WHERE access = 1'),
        pending: n("SELECT COUNT(*) AS n FROM payments WHERE status = 'pending'"),
        paid: n("SELECT COUNT(*) AS n FROM payments WHERE status = 'approved'"),
        referrals: n('SELECT COUNT(*) AS n FROM referrals'),
      };
    },
    referralCount: (byId: number) => Number((db.prepare('SELECT COUNT(*) AS n FROM referrals WHERE by_id = ?').get(byId) as { n: number }).n),
    getSetting(key: string): string | null { return (db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined)?.value ?? null; },
    setSetting(key: string, value: string) { db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value); },
    grant,

    // ----- To‘lov cheklari -----
    pendingPayment(userId: number): number | null {
      const r = db.prepare("SELECT id FROM payments WHERE user_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1").get(userId) as { id: number } | undefined;
      return r?.id ?? null;
    },
    createPayment(userId: number): number {
      const row = db.prepare("INSERT INTO payments (user_id, status, created_at) VALUES (?, 'pending', ?) RETURNING id").get(userId, now()) as { id: number };
      return Number(row.id);
    },
    /** Adminga yetib bormagan chek: qator saqlanadi (ID qayta ishlatilmaydi), lekin kutilayotgan emas. */
    failPayment(id: number) { db.prepare("UPDATE payments SET status = 'failed', decided_at = ? WHERE id = ? AND status = 'pending'").run(now(), id); },
    /** Rad etish: faqat kutilayotgan chek uchun, bir marta. Foydalanuvchi ID qaytadi. */
    rejectPayment(id: number): number | null {
      const r = db.prepare("SELECT user_id FROM payments WHERE id = ? AND status = 'pending'").get(id) as { user_id: number } | undefined;
      if (!r) return null;
      const res = db.prepare("UPDATE payments SET status = 'rejected', decided_at = ? WHERE id = ? AND status = 'pending'").run(now(), id);
      return Number(res.changes) > 0 ? r.user_id : null;
    },
    /** Tasdiqlash: chek holati o‘zgaradi va foydalanuvchiga bog‘langan yangi kod beriladi. Ikki marta bosilsa null. */
    approvePayment(id: number): { userId: number; code: string; expiresAt: number } | null {
      const r = db.prepare("SELECT user_id FROM payments WHERE id = ? AND status = 'pending'").get(id) as { user_id: number } | undefined;
      if (!r) return null;
      const res = db.prepare("UPDATE payments SET status = 'approved', decided_at = ? WHERE id = ? AND status = 'pending'").run(now(), id);
      if (!(Number(res.changes) > 0)) return null;
      const created = now(), expiresAt = created + ttlDays * 86_400_000;
      for (;;) {
        const code = newCode();
        const ins = db.prepare("INSERT OR IGNORE INTO codes (code, user_id, status, payment_id, created_at, expires_at) VALUES (?, ?, 'unused', ?, ?, ?)")
          .run(code, r.user_id, id, created, expiresAt);
        if (Number(ins.changes) > 0) return { userId: r.user_id, code, expiresAt };
      }
    },

    // ----- Kodlar -----
    /** Kodni faqat egasi ishlata oladi, bir marta. Begona kod "invalid" ko‘rinadi (mavjudligi sezilmasin). */
    redeem(userId: number, raw: string): RedeemResult {
      const f = fails.get(userId);
      if (f && f.reset > now() && f.count >= MAX_FAILS) return 'locked';
      const fail = (r: RedeemResult): RedeemResult => {
        const cur = f && f.reset > now() ? f : { count: 0, reset: now() + FAIL_WINDOW_MS };
        fails.set(userId, { count: cur.count + 1, reset: cur.reset });
        return r;
      };
      const code = normalizeCode(raw);
      if (code.length !== CODE_LEN) return fail('invalid');
      const row = db.prepare('SELECT user_id, status, expires_at FROM codes WHERE code = ?').get(code) as { user_id: number; status: string; expires_at: number } | undefined;
      if (!row || row.user_id !== userId) return fail('invalid');
      if (row.status === 'revoked') return fail('revoked');
      if (row.status === 'used') return fail('used');
      if (row.status === 'expired' || row.expires_at <= now()) {
        db.prepare("UPDATE codes SET status = 'expired' WHERE code = ? AND status = 'unused'").run(code);
        return fail('expired');
      }
      const res = db.prepare("UPDATE codes SET status = 'used', used_at = ? WHERE code = ? AND status = 'unused' AND user_id = ?").run(now(), code, userId);
      if (!(Number(res.changes) > 0)) return fail('used');
      grant(userId);
      fails.delete(userId);
      return 'ok';
    },
    codeStatus(code: string): CodeStatus | null {
      const row = db.prepare('SELECT status, expires_at FROM codes WHERE code = ?').get(normalizeCode(code)) as { status: CodeStatus; expires_at: number } | undefined;
      if (!row) return null;
      return row.status === 'unused' && row.expires_at <= now() ? 'expired' : row.status;
    },
    /** Kod yoki foydalanuvchi ID bo‘yicha bekor qiladi. Ishlatilgan kod bo‘lsa, ruxsat ham olib tashlanadi. Bekor qilinganlar soni qaytadi. */
    revoke(target: string): number {
      const asId = /^\d+$/.test(target.trim()) ? Number(target) : null;
      const rows = (asId !== null
        ? db.prepare("SELECT code, user_id, status FROM codes WHERE user_id = ? AND status IN ('unused','used')").all(asId)
        : db.prepare("SELECT code, user_id, status FROM codes WHERE code = ? AND status IN ('unused','used')").all(normalizeCode(target))) as { code: string; user_id: number; status: string }[];
      for (const r of rows) {
        db.prepare("UPDATE codes SET status = 'revoked' WHERE code = ?").run(r.code);
        db.prepare('UPDATE profiles SET access = 0 WHERE id = ?').run(r.user_id);
      }
      if (asId !== null) {   // kodsiz qo‘lda berilgan ruxsat (/grant) ham olinadi
        const had = profileRow(asId)?.access === 1;
        if (had) { db.prepare('UPDATE profiles SET access = 0 WHERE id = ?').run(asId); if (!rows.length) return 1; }
      }
      return rows.length;
    },
  };
}
export type Access = ReturnType<typeof createAccess>;
