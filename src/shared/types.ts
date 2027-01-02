export type Currency = 'UZS' | 'USD' | 'RUB';
/** Kurs berilmagan eski yozuvlar uchun: 1 RUB = ? UZS. */
export const DEFAULT_RUB_RATE = 150;
export type TxType = 'income' | 'expense' | 'saving';

/** Pul doim butun sonda: so‘m yoki dollarning 1/100 qismi. */
export interface Tx {
  id: string;
  type: TxType;
  amount: number;          // saving: musbat = jamg‘armaga, manfiy = jamg‘armadan
  currency: Currency;
  rate: number;            // yozuv paytidagi 1 USD = ? UZS
  rubRate?: number;        // yozuv paytidagi 1 RUB = ? UZS (eski yozuvlarda yo‘q)
  date: string;            // YYYY-MM-DD
  category: string;
  tags: string[];
  note: string;
  goalId?: string;
  recurringId?: string;
  period?: string;         // doimiy to‘lov qaysi oy uchun (YYYY-MM)
  parentId?: string;       // avtomatik tejash qaysi kirimdan yaratilgan
}
export interface Recurring {
  id: string; type: 'income' | 'expense'; title: string; amount: number;
  currency: Currency; category: string; day: number;
}
export interface Goal { id: string; name: string; target: number; currency: Currency; emergency: boolean }
export interface Settings {
  currency: Currency;
  rate: number;            // 1 USD = ? UZS
  rubRate?: number;        // 1 RUB = ? UZS
  autoRate?: boolean;      // Markaziy bank kursi avtomatik (standart: yoqilgan)
  rateDate?: string;       // avtomatik kurs sanasi (YYYY-MM-DD)
  percent: number;         // har kirimdan %
  bonusShare: number;      // bazadan ortiq qismdan %
  baselineMode: 'average' | 'minimal' | 'manual';
  manualBaseline: number;  // asosiy valyutada, 1/100
  remindIncome: boolean;
  remindBills: boolean;
  remindMonth: boolean;
}
export interface State { version: 1; txs: Tx[]; recurring: Recurring[]; goals: Goal[]; settings: Settings;
  /** Katalogdan faollashtirilgan modullar (asosiy modul doim faol). */ modules?: string[] }

export const EXPENSE_CATEGORIES = ['Oziq-ovqat', 'Transport', 'Ijara', 'Kommunal', 'Aloqa', 'Sog‘liq', 'Ta’lim', 'Kiyim', 'Dam olish', 'Qarz', 'Boshqa'];
export const INCOME_CATEGORIES = ['Maosh', 'Loyiha', 'Bonus', 'Savdo', 'Sovg‘a', 'Boshqa'];

export const emptyState = (): State => ({
  version: 1, txs: [], recurring: [],
  goals: [{ id: 'cushion', name: 'Moliyaviy yostiqcha', target: 1_000_000_000, currency: 'UZS', emergency: true }],
  settings: { currency: 'UZS', rate: 12000, rubRate: DEFAULT_RUB_RATE, autoRate: true, percent: 10, bonusShare: 50, baselineMode: 'average', manualBaseline: 0, remindIncome: true, remindBills: true, remindMonth: true },
});
