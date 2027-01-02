/** Markaziy bank (cbu.uz) kurslari: 1 USD va 1 RUB necha so‘m. */
export interface Rates { usd: number; rub: number; date: string }

const RANGE = { USD: [3_000, 60_000], RUB: [20, 2_000] } as const;   // g‘alati javobni (xato/hujum) qabul qilmaslik uchun

/** cbu.uz JSON javobi: [{ Ccy: "USD", Nominal: "1", Rate: "12303.85", Date: "31.12.2026" }, ...] */
export function parseCbu(data: unknown): Rates | null {
  if (!Array.isArray(data)) return null;
  const perUnit = (code: 'USD' | 'RUB') => {
    const row = data.find(r => r && typeof r === 'object' && (r as { Ccy?: unknown }).Ccy === code) as { Nominal?: unknown; Rate?: unknown; Date?: unknown } | undefined;
    if (!row) return null;
    const rate = Number(String(row.Rate).replace(',', '.')), nominal = Number(row.Nominal) || 1;
    const value = rate / nominal;
    const [lo, hi] = RANGE[code];
    return Number.isFinite(value) && value >= lo && value <= hi ? { value, date: String(row.Date ?? '') } : null;
  };
  const usd = perUnit('USD'), rub = perUnit('RUB');
  if (!usd || !rub) return null;
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(usd.date);
  return { usd: Math.round(usd.value * 100) / 100, rub: Math.round(rub.value * 1000) / 1000, date: m ? `${m[3]}-${m[2]}-${m[1]}` : '' };
}
