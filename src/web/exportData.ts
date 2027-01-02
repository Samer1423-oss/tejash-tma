import { exportFile } from '../shared/export.ts';
import type { Key } from '../shared/i18n.ts';
import type { State } from '../shared/types.ts';
import { api, serverMode } from './store.ts';
import { tg } from './telegram.ts';

/** Telegram ichida fayl bot orqali chatga yuboriladi, brauzerda yuklab olinadi. Qaytadi: foydalanuvchiga xabar (yoki bo‘sh). */
export async function exportData(state: State, format: 'csv' | 'json', t: (k: Key) => string): Promise<string> {
  if (serverMode) {
    tg?.requestWriteAccess?.();
    const res = await api('export', 'POST', { format }).catch(() => null);
    return res?.ok ? t('set.sent') : t('set.notSent');
  }
  const f = exportFile(state, format);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([f.body], { type: f.mime }));
  a.download = f.name; a.click(); URL.revokeObjectURL(a.href);
  return '';
}
