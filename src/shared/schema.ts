import { z } from 'zod';

const id = z.string().min(1).max(80);
const text = z.string().max(200);
const money = z.number().int().min(-1e15).max(1e15);
const positive = money.refine(n => n >= 0);
const currency = z.enum(['UZS', 'USD', 'RUB']);
const date = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);

export const stateSchema = z.object({
  version: z.literal(1),
  txs: z.array(z.object({
    id, type: z.enum(['income', 'expense', 'saving']), amount: money, currency, rate: z.number().positive(), rubRate: z.number().positive().optional(), date,
    category: text, tags: z.array(text).max(20), note: text,
    goalId: id.optional(), recurringId: id.optional(), period: text.optional(), parentId: id.optional(),
  })).max(20000),
  recurring: z.array(z.object({ id, type: z.enum(['income', 'expense']), title: text, amount: positive, currency, category: text, day: z.number().int().min(1).max(31) })).max(200),
  goals: z.array(z.object({ id, name: text, target: positive, currency, emergency: z.boolean() })).max(50),
  modules: z.array(id).max(30).optional(),
  settings: z.object({
    currency, rate: z.number().positive(), rubRate: z.number().positive().optional(), autoRate: z.boolean().optional(), rateDate: z.string().max(10).optional(), percent: z.number().min(0).max(100), bonusShare: z.number().min(0).max(100),
    baselineMode: z.enum(['average', 'minimal', 'manual']), manualBaseline: positive,
    remindIncome: z.boolean(), remindBills: z.boolean(), remindMonth: z.boolean(),
  }),
});
