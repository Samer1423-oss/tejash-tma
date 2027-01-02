import Database from 'better-sqlite3';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { State } from '../src/shared/types.ts';

export function openDb(path: string, keyHex: string) {
  if (!/^[0-9a-f]{64}$/i.test(keyHex)) throw new Error('DATA_KEY 64 ta hex belgidan iborat bo‘lishi kerak');
  const key = Buffer.from(keyHex, 'hex');
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, data BLOB NOT NULL, rev INTEGER NOT NULL, reminded TEXT)');

  // AES-256-GCM: [12 bayt IV][16 bayt tag][shifrlangan JSON]; AAD = foydalanuvchi ID
  const seal = (id: number, state: State) => {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', key, iv);
    c.setAAD(Buffer.from(String(id)));
    const enc = Buffer.concat([c.update(JSON.stringify(state)), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), enc]);
  };
  const open = (id: number, blob: Buffer): State => {
    const d = createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12));
    d.setAAD(Buffer.from(String(id)));
    d.setAuthTag(blob.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(blob.subarray(28)), d.final()]).toString());
  };
  type Row = { id: number; data: Buffer; rev: number; reminded: string | null };
  const row = (id: number) => db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Row | undefined;

  return {
    sqlite: db,   // profil, to‘lov va kodlar jadvallari (access.ts) shu bazada
    get(id: number) {
      const r = row(id);
      return r ? { state: open(id, r.data), rev: r.rev } : { state: null, rev: 0 };
    },
    /** rev mos kelmasa (boshqa qurilma yozgan bo‘lsa) null. */
    put(id: number, state: State, rev: number): number | null {
      const current = row(id)?.rev ?? 0;
      if (current !== rev) return null;
      db.prepare('INSERT INTO users (id, data, rev) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, rev = excluded.rev')
        .run(id, seal(id, state), rev + 1);
      return rev + 1;
    },
    remove: (id: number) => { db.prepare('DELETE FROM users WHERE id = ?').run(id); },
    all: () => (db.prepare('SELECT * FROM users').all() as Row[]),
    decrypt: open,
    markReminded: (id: number, date: string) => { db.prepare('UPDATE users SET reminded = ? WHERE id = ?').run(date, id); },
  };
}
export type Db = ReturnType<typeof openDb>;
