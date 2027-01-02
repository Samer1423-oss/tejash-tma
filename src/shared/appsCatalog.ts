import { toCyrillic, type Lang } from './i18n.ts';
import type { State } from './types.ts';

/**
 * Modullar katalogi (storefront). YANGI MODUL QO‘SHISH: pastdagi CATALOG ga bitta obyekt yozing
 * (id, ikonka, kategoriya, matnlar uz/ru/en; kirill matn o‘zbek lotindan o‘zi chiqadi),
 * so‘ng src/web/ModuleHost.tsx dagi MODULE_SCREENS ga shu id uchun ekranni ulang.
 */
export type Loc = { uz: string; ru: string; en: string };
export const loc = (l: Loc, lang: Lang) => lang === 'ru' ? l.ru : lang === 'en' ? l.en : lang === 'uz-cyrl' ? toCyrillic(l.uz) : l.uz;

export type CategoryId = 'save' | 'plan' | 'report';
export type PreviewKind = 'balance' | 'progress' | 'reserve' | 'calendar' | 'goals' | 'export' | 'bars';
/** pro: ruxsat (to‘lov yoki kod) kerak. free: faqat serverga bog‘liq bo‘lmagan modul uchun ajratilgan. */
export type Tier = 'pro' | 'free';
export type Badge = 'core' | 'new' | 'rec';
export type IconName = 'home' | 'shield' | 'repeat' | 'target' | 'download';
export type Tint = 'accent' | 'income' | 'saving' | 'expense';

export interface CatalogApp {
  id: string; /** Ikonka kaliti (src/web/Previews.tsx dagi ICONS) */ icon: IconName; tint: Tint; category: CategoryId; tier: Tier; badge?: Badge; version: string;
  /** Asosiy modul: o‘chirib bo‘lmaydi, doim faol. */
  core?: boolean;
  name: Loc; tagline: Loc; about: Loc; features: Loc[];
  previews: { kind: PreviewKind; caption: Loc }[];
}

export const CATEGORIES: { id: 'all' | CategoryId; key: 'store.cat.all' | 'store.cat.save' | 'store.cat.plan' | 'store.cat.report' }[] = [
  { id: 'all', key: 'store.cat.all' }, { id: 'save', key: 'store.cat.save' }, { id: 'plan', key: 'store.cat.plan' }, { id: 'report', key: 'store.cat.report' },
];

export const CATALOG: CatalogApp[] = [
  {
    id: 'core', icon: 'home', tint: 'accent', category: 'save', tier: 'pro', badge: 'core', version: '1.0', core: true,
    name: { uz: 'Tejamkor Core', ru: 'Tejamkor Core', en: 'Tejamkor Core' },
    tagline: { uz: 'O‘zgaruvchan daromad uchun asosiy hisob', ru: 'Основной учёт для нерегулярного дохода', en: 'Core tracking for irregular income' },
    about: {
      uz: 'Daromad va chiqimlarni yuriting, har oyni bazaviy oyingiz bilan taqqoslang va oy qanday o‘tayotganini bir qarashda ko‘ring.',
      ru: 'Ведите доходы и расходы, сравнивайте каждый месяц с базовым и видьте, как идёт месяц, с одного взгляда.',
      en: 'Track income and expenses, compare every month with your base month and see how the month is going at a glance.',
    },
    features: [
      { uz: 'Daromad va chiqim yozuvlari', ru: 'Записи доходов и расходов', en: 'Income and expense entries' },
      { uz: 'Bazaviy oy bilan taqqoslash', ru: 'Сравнение с базовым месяцем', en: 'Comparison with your base month' },
      { uz: 'Oylik balans va tejash ko‘rsatkichi', ru: 'Баланс месяца и доля накоплений', en: 'Monthly balance and saving rate' },
      { uz: '3 valyuta: so‘m, dollar, rubl', ru: '3 валюты: сум, доллар, рубль', en: '3 currencies: UZS, USD, RUB' },
    ],
    previews: [
      { kind: 'balance', caption: { uz: 'Oylik balans', ru: 'Баланс месяца', en: 'Monthly balance' } },
      { kind: 'progress', caption: { uz: 'Bazaviy oy bilan taqqoslash', ru: 'Сравнение с базовым месяцем', en: 'Base month comparison' } },
    ],
  },
  {
    id: 'reserve', icon: 'shield', tint: 'saving', category: 'save', tier: 'pro', badge: 'rec', version: '1.0',
    name: { uz: 'Aqlli Zaxira (10–20%)', ru: 'Умный резерв (10–20%)', en: 'Smart Reserve (10–20%)' },
    tagline: { uz: 'Har daromaddan foizni o‘zi tejaydi', ru: 'Сам откладывает процент с дохода', en: 'Sets a percentage aside automatically' },
    about: {
      uz: 'Daromad tushganda belgilangan foizni jamg‘armaga o‘tkazadi. Yaxshi oyda bazadan ortiq qismdan qo‘shimcha ulush ajratadi va moliyaviy yostiqchangizni to‘ldiradi.',
      ru: 'При поступлении дохода переводит выбранный процент в накопления. В удачный месяц откладывает дополнительную долю с суммы сверх базы и пополняет финансовую подушку.',
      en: 'Moves your chosen percentage to savings whenever income arrives. In a good month it sets aside an extra share above your base and fills your financial cushion.',
    },
    features: [
      { uz: 'Har daromaddan 10–20% avtomatik tejash', ru: 'Автоматически 10–20% с каждого дохода', en: 'Automatic 10–20% of every income' },
      { uz: 'Yaxshi oy bonusi: bazadan ortiq qismdan ulush', ru: 'Бонус удачного месяца: доля сверх базы', en: 'Good-month bonus: a share above your base' },
      { uz: 'Moliyaviy yostiqcha', ru: 'Финансовая подушка', en: 'Financial cushion' },
      { uz: 'Oy qoldig‘ini jamg‘armaga o‘tkazish', ru: 'Перевод остатка месяца в накопления', en: 'Move the month’s leftover to savings' },
    ],
    previews: [
      { kind: 'reserve', caption: { uz: 'Tejash foizi', ru: 'Процент накопления', en: 'Saving percentage' } },
      { kind: 'goals', caption: { uz: 'Moliyaviy yostiqcha', ru: 'Финансовая подушка', en: 'Financial cushion' } },
    ],
  },
  {
    id: 'recurring', icon: 'repeat', tint: 'expense', category: 'plan', tier: 'pro', badge: 'new', version: '1.0',
    name: { uz: 'Takrorlanuvchi To‘lovlar', ru: 'Регулярные платежи', en: 'Recurring Payments' },
    tagline: { uz: 'Muntazam chiqim va kutilayotgan tushumlar', ru: 'Регулярные расходы и ожидаемые поступления', en: 'Regular bills and expected income' },
    about: {
      uz: 'Ijara, kommunal, aloqa kabi muntazam to‘lovlarni va maosh yoki shartnoma tushumlarini kalendarda ko‘ring. Bir bosishda «to‘landi» yoki «tushdi» deb belgilang.',
      ru: 'Видьте в календаре регулярные платежи вроде аренды, коммунальных и связи, а также зарплату и поступления по договорам. Отмечайте «оплачено» или «поступило» одним нажатием.',
      en: 'See regular bills such as rent, utilities and phone, plus salary or contract income, on a calendar. Mark them paid or received with one tap.',
    },
    features: [
      { uz: 'Muntazam chiqimlar', ru: 'Регулярные расходы', en: 'Regular bills' },
      { uz: 'Kutilayotgan tushumlar', ru: 'Ожидаемые поступления', en: 'Expected income' },
      { uz: 'Oy kalendari: qaysi kuni nima', ru: 'Календарь месяца: что и в какой день', en: 'Month calendar: what is due when' },
      { uz: 'Bir bosishda «to‘landi» / «tushdi»', ru: 'Отметка «оплачено» / «поступило»', en: 'One-tap “paid” / “received”' },
    ],
    previews: [{ kind: 'calendar', caption: { uz: 'Oy kalendari', ru: 'Календарь месяца', en: 'Month calendar' } }],
  },
  {
    id: 'goals', icon: 'target', tint: 'accent', category: 'plan', tier: 'pro', version: '1.0',
    name: { uz: 'Maqsadlar (Goals)', ru: 'Цели (Goals)', en: 'Goals' },
    tagline: { uz: 'Alohida jamg‘arma maqsadlari', ru: 'Отдельные цели накоплений', en: 'Separate savings goals' },
    about: {
      uz: 'Telefon, safar yoki ta’lim uchun alohida maqsad oching va progress-bar orqali yo‘lni kuzating.',
      ru: 'Заведите отдельную цель на телефон, поездку или учёбу и следите за прогрессом по полосе.',
      en: 'Create a separate goal for a phone, a trip or tuition and follow your progress on a bar.',
    },
    features: [
      { uz: 'Cheksiz alohida maqsadlar', ru: 'Отдельные цели без ограничений', en: 'Any number of separate goals' },
      { uz: 'Progress-bar bilan kuzatuv', ru: 'Прогресс на полосе', en: 'Progress bars' },
      { uz: 'Jamg‘armaga pul o‘tkazish va qaytarib olish', ru: 'Пополнение и снятие с накоплений', en: 'Transfer to and from savings' },
    ],
    previews: [{ kind: 'goals', caption: { uz: 'Maqsadlar', ru: 'Цели', en: 'Goals' } }],
  },
  {
    id: 'export', icon: 'download', tint: 'income', category: 'report', tier: 'pro', badge: 'new', version: '1.0',
    name: { uz: 'Eksport & Hisobot', ru: 'Экспорт и отчёты', en: 'Export & Reports' },
    tagline: { uz: 'CSV, JSON va oylik solishtirma', ru: 'CSV, JSON и сравнение по месяцам', en: 'CSV, JSON and monthly comparison' },
    about: {
      uz: 'Yozuvlaringizni CSV yoki JSON fayl qilib oling, oxirgi olti oyni solishtiring va xarajatlar qaysi kategoriyaga ketganini ko‘ring.',
      ru: 'Получите записи файлом CSV или JSON, сравните последние шесть месяцев и посмотрите, на какие категории уходят расходы.',
      en: 'Get your entries as a CSV or JSON file, compare the last six months and see which categories your spending goes to.',
    },
    features: [
      { uz: 'CSV va JSON eksport', ru: 'Экспорт CSV и JSON', en: 'CSV and JSON export' },
      { uz: 'Oxirgi 6 oylik solishtirma', ru: 'Сравнение за 6 месяцев', en: 'Six-month comparison' },
      { uz: 'Xarajatlar kategoriyalar bo‘yicha', ru: 'Расходы по категориям', en: 'Spending by category' },
      { uz: 'Fayl Telegram chatingizga yuboriladi', ru: 'Файл приходит в чат Telegram', en: 'File is sent to your Telegram chat' },
    ],
    previews: [
      { kind: 'bars', caption: { uz: 'Oylik solishtirma', ru: 'Сравнение по месяцам', en: 'Monthly comparison' } },
      { kind: 'export', caption: { uz: 'Eksport', ru: 'Экспорт', en: 'Export' } },
    ],
  },
];

export const findApp = (id: string | null | undefined) => CATALOG.find(a => a.id === id);

/** Faol modullar: asosiy doim; qolganlari foydalanuvchi faollashtirgan yoki allaqachon ma’lumoti bor (eski foydalanuvchilar uchun). */
export function activeIds(s: State | null): Set<string> {
  const on = new Set<string>(CATALOG.filter(a => a.core).map(a => a.id));
  if (!s) return on;
  for (const id of s.modules ?? []) if (findApp(id)) on.add(id);
  if (s.recurring.length) on.add('recurring');
  if (s.goals.some(g => !g.emergency)) on.add('goals');
  return on;
}

/** Deep link: `?m=goals` (bot tugmasi) yoki Telegram `startapp=goals` (start_param). Noma’lum id e’tiborsiz. */
export function parseDeepLink(search: string, startParam?: string | null): string | null {
  const fromQuery = new URLSearchParams(search).get('m');
  const raw = (fromQuery ?? startParam ?? '').trim().toLowerCase();
  return findApp(raw)?.id ?? null;
}

export function searchApps(apps: CatalogApp[], query: string, lang: Lang): CatalogApp[] {
  const q = query.trim().toLowerCase();
  if (!q) return apps;
  return apps.filter(a => [loc(a.name, lang), loc(a.tagline, lang), ...a.features.map(f => loc(f, lang))].join(' ').toLowerCase().includes(q));
}
