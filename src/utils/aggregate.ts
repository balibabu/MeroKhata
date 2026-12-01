import { getCategory, type Category } from '@/data/categories';
import { daysBetween, startOfDay } from '@/lib/dates';
import { round2 } from '@/lib/money';
import type { Entry } from '@/models/entry';
import type { PeriodKey } from '@/models/period';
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

export function getEarliestDate(entries: Entry[]): Date | null {
  let earliest: Date | null = null;
  for (const entry of entries) {
    if (!earliest || entry.date < earliest) {
      earliest = entry.date;
    }
  }
  return earliest;
}

export function summarize(
  entries: Entry[],
  period: PeriodKey,
  now: Date = new Date(),
): Summary {
  const anchor = getEarliestDate(entries);
  const range = getPeriodRange(period, now, anchor);
  const buckets: BucketTotals[] = getBuckets(period, now, anchor).map(bucket => ({
    ...bucket,
    income: 0,
    expense: 0,
  }));

  let income = 0;
  let expense = 0;
  let count = 0;
  const byCategory = new Map<string, { category: Category; total: number }>();

  for (const entry of entries) {
    if (entry.date < range.start || entry.date > range.end) {
      continue;
    }
    count += 1;
    const amount = round2(entry.amount);
    const bucket = findBucket(buckets, entry.date);
    if (entry.type === 'income') {
      income += amount;
      if (bucket) {
        bucket.income += amount;
      }
      continue;
    }
    expense += amount;
    if (bucket) {
      bucket.expense += amount;
    }
    const category = getCategory(entry.category, 'expense');
    const current = byCategory.get(category.key) ?? { category, total: 0 };
    current.total += amount;
    byCategory.set(category.key, current);
  }

  income = round2(income);
  expense = round2(expense);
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
    count,
    buckets,
    categories,
    topCategory: categories[0] ?? null,
    isEmpty: count === 0,
  };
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
