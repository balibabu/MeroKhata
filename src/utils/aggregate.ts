import { getCategory, type Category } from '@/data/categories';
import { daysBetween, fromDayKey, startOfDay } from '@/lib/dates';
import { round2 } from '@/lib/money';
import type { Entry } from '@/models/entry';
import type { PeriodKey } from '@/models/period';
import type { Totals, TotalsMap } from '@/models/totals';
import { findBucket, getBuckets, getPeriodRange, type Bucket, type PeriodRange } from './period';

export interface BucketTotals extends Bucket {
  income: number;
  expense: number;
}

export interface CategoryTotal {
  category: Category;
  total: number;
  share: number;
}

export type InsightTone = 'positive' | 'negative' | 'neutral';

export interface Insight {
  text: string;
  tone: InsightTone;
}

export interface Summary {
  period: PeriodKey;
  range: PeriodRange;
  income: number;
  expense: number;
  net: number;
  percentOfIncome: number | null;
  overspent: boolean;
  avgDailyExpense: number;
  days: number;
  count: number;
  buckets: BucketTotals[];
  categories: CategoryTotal[];
  topCategory: CategoryTotal | null;
  isEmpty: boolean;
}

export interface PeriodTotals {
  daily: TotalsMap;
  monthly: TotalsMap;
}

interface RunningTotal {
  income: number;
  expense: number;
  count: number;
}

type CategoryTotals = Map<string, { category: Category; total: number }>;

function emptyBuckets(period: PeriodKey, now: Date, anchor: Date | null): BucketTotals[] {
  return getBuckets(period, now, anchor).map(bucket => ({
    ...bucket,
    income: 0,
    expense: 0,
  }));
}

function addExpenseCategory(byCategory: CategoryTotals, key: string, amount: number): void {
  const category = getCategory(key, 'expense');
  const current = byCategory.get(category.key) ?? { category, total: 0 };
  current.total += amount;
  byCategory.set(category.key, current);
}

function finalize(
  period: PeriodKey,
  range: PeriodRange,
  buckets: BucketTotals[],
  running: RunningTotal,
  byCategory: CategoryTotals,
  now: Date,
): Summary {
  const income = round2(running.income);
  const expense = round2(running.expense);
  const net = round2(income - expense);
  const percentOfIncome =
    income > 0 ? Math.round((Math.abs(net) / income) * 100) : null;
  const today = startOfDay(now);
  const elapsed = Math.max(1, daysBetween(range.start, today) + 1);

  const categories: CategoryTotal[] = [...byCategory.values()]
    .map(item => ({
      category: item.category,
      total: round2(item.total),
      share: expense > 0 ? item.total / expense : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    period,
    range,
    income,
    expense,
    net,
    percentOfIncome,
    overspent: net < 0,
    avgDailyExpense: round2(expense / elapsed),
    days: elapsed,
    count: running.count,
    buckets,
    categories,
    topCategory: categories[0] ?? null,
    isEmpty: running.count === 0,
  };
}

export function getEarliestDate(entries: Entry[]): Date | null {
  let earliest: Date | null = null;
  for (const entry of entries) {
    if (!earliest || entry.date < earliest) {
      earliest = entry.date;
    }
  }
  return earliest;
}

export function totalsOf(entries: Entry[]): Totals {
  const totals: Totals = { income: 0, expense: 0, categories: {}, entries: 0 };
  for (const entry of entries) {
    totals.entries += 1;
    if (entry.type === 'income') {
      totals.income += entry.amount;
      continue;
    }
    totals.expense += entry.amount;
    const key = getCategory(entry.category, 'expense').key;
    totals.categories[key] = (totals.categories[key] ?? 0) + entry.amount;
  }
  return totals;
}

export function summarize(
  entries: Entry[],
  period: PeriodKey,
  now: Date = new Date(),
): Summary {
  const anchor = getEarliestDate(entries);
  const range = getPeriodRange(period, now, anchor);
  const buckets = emptyBuckets(period, now, anchor);
  const running: RunningTotal = { income: 0, expense: 0, count: 0 };
  const byCategory: CategoryTotals = new Map();

  for (const entry of entries) {
    if (entry.date < range.start || entry.date > range.end) {
      continue;
    }
    running.count += 1;
    const amount = round2(entry.amount);
    const bucket = findBucket(buckets, entry.date);
    if (entry.type === 'income') {
      running.income += amount;
      if (bucket) {
        bucket.income += amount;
      }
      continue;
    }
    running.expense += amount;
    if (bucket) {
      bucket.expense += amount;
    }
    addExpenseCategory(byCategory, getCategory(entry.category, 'expense').key, amount);
  }

  return finalize(period, range, buckets, running, byCategory, now);
}

function totalsDate(key: string, level: 'days' | 'months'): Date | null {
  return fromDayKey(level === 'days' ? key : `${key}-01`);
}

function earliestTotalsDate(totals: PeriodTotals): Date | null {
  let earliest: Date | null = null;
  const consider = (key: string, level: 'days' | 'months') => {
    const date = totalsDate(key, level);
    if (date && (!earliest || date < earliest)) {
      earliest = date;
    }
  };
  Object.keys(totals.monthly).forEach(key => consider(key, 'months'));
  Object.keys(totals.daily).forEach(key => consider(key, 'days'));
  return earliest;
}

export function summarizeTotals(
  totals: PeriodTotals,
  period: PeriodKey,
  now: Date = new Date(),
): Summary {
  const anchor = earliestTotalsDate(totals);
  const range = getPeriodRange(period, now, anchor);
  const buckets = emptyBuckets(period, now, anchor);
  const running: RunningTotal = { income: 0, expense: 0, count: 0 };
  const byCategory: CategoryTotals = new Map();

  const add = (total: Totals, date: Date) => {
    const bucket = findBucket(buckets, date);
    if (!bucket) {
      return;
    }
    running.income += total.income;
    running.expense += total.expense;
    running.count += total.entries;
    bucket.income += total.income;
    bucket.expense += total.expense;
    for (const [key, amount] of Object.entries(total.categories ?? {})) {
      addExpenseCategory(byCategory, key, amount);
    }
  };

  for (const [key, total] of Object.entries(totals.daily)) {
    const date = totalsDate(key, 'days');
    if (date) {
      add(total, date);
    }
  }
  for (const [key, total] of Object.entries(totals.monthly)) {
    const date = totalsDate(key, 'months');
    if (date) {
      add(total, date);
    }
  }

  return finalize(period, range, buckets, running, byCategory, now);
}

export function buildInsight(summary: Summary): Insight {
  if (summary.income === 0) {
    return { text: 'No income recorded yet', tone: 'neutral' };
  }
  const percent = summary.percentOfIncome ?? 0;
  if (summary.net >= 0) {
    return { text: `You kept ${percent}% of your income`, tone: 'positive' };
  }
  return {
    text: `You spent ${percent}% more than you earned`,
    tone: 'negative',
  };
}
