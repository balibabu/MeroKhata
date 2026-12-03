import type { Entry } from '@/models/entry';
import { buildInsight, getEarliestDate, summarize, summarizeTotals, totalsOf } from '@/utils/aggregate';

const now = new Date(2026, 10, 15, 14, 30);

function makeEntry(
  id: string,
  type: Entry['type'],
  amount: number,
  category: string,
  note: string,
  date: Date,
): Entry {
  return {
    id,
    workspaceId: 'ws',
    type,
    amount,
    category,
    note,
    date,
    createdBy: 'u1',
    createdAt: date,
    updatedAt: date,
  };
}

const entries: Entry[] = [
  makeEntry('salary', 'income', 2800, 'Salary', 'Monthly pay', new Date(2026, 10, 2)),
  makeEntry('lunch', 'expense', 18, 'Food', 'Lunch', new Date(2026, 10, 14, 12)),
  makeEntry('taxi', 'expense', 12, 'Transport', 'Taxi', new Date(2026, 10, 15, 8)),
  makeEntry('rent', 'expense', 720, 'Bills', 'Rent', new Date(2026, 9, 1)),
  makeEntry('gig', 'income', 200, 'Freelance', 'Design gig', new Date(2026, 10, 10)),
  makeEntry('mystery', 'expense', 30, 'Unknown', '', new Date(2026, 10, 13)),
];

describe('getEarliestDate', () => {
  it('finds the oldest entry date', () => {
    expect(getEarliestDate(entries)?.getDate()).toBe(1);
    expect(getEarliestDate([])).toBeNull();
  });
});

describe('summarize', () => {
  it('totals income, expenses and net for the month', () => {
    const summary = summarize(entries, 'month', now);
    expect(summary.income).toBe(3000);
    expect(summary.expense).toBe(60);
    expect(summary.net).toBe(2940);
    expect(summary.count).toBe(5);
    expect(summary.percentOfIncome).toBe(98);
    expect(summary.overspent).toBe(false);
    expect(summary.isEmpty).toBe(false);
  });

  it('excludes entries outside the calendar week', () => {
    const week = summarize(entries, 'week', now);
    expect(week.count).toBe(1);
    expect(week.income).toBe(0);
    expect(week.expense).toBe(12);
    expect(week.days).toBe(1);
  });

  it('excludes entries from other months', () => {
    const month = summarize(entries, 'month', now);
    expect(month.count).toBe(5);
    expect(month.expense).toBe(60);
    expect(month.days).toBe(15);
  });

  it('only counts the current calendar year', () => {
    const summary = summarize(
      [
        makeEntry('old', 'expense', 100, 'Food', 'Last year', new Date(2025, 11, 31, 23, 59)),
        makeEntry('new', 'expense', 40, 'Food', 'This year', new Date(2026, 0, 1)),
      ],
      'year',
      new Date(2026, 0, 1, 10),
    );
    expect(summary.count).toBe(1);
    expect(summary.expense).toBe(40);
    expect(summary.days).toBe(1);
    expect(summary.buckets[0].expense).toBe(40);
    expect(summary.buckets[11].expense).toBe(0);
  });

  it('uses the earliest entry as the anchor for all time', () => {
    const all = summarize(entries, 'all', now);
    expect(all.income).toBe(3000);
    expect(all.expense).toBe(780);
    expect(all.net).toBe(2220);
    expect(all.range.start.getDate()).toBe(1);
    expect(all.days).toBe(46);
  });

  it('averages daily expense over the elapsed days', () => {
    expect(summarize(entries, 'month', now).avgDailyExpense).toBe(4);
    expect(summarize(entries, 'week', now).avgDailyExpense).toBe(12);
    expect(summarize(entries, 'all', now).avgDailyExpense).toBe(16.96);
  });

  it('breaks spending down by category sorted by total', () => {
    const { categories } = summarize(entries, 'month', now);
    expect(categories.map(item => item.category.key)).toEqual(['Other', 'Food', 'Transport']);
    expect(categories[0].total).toBe(30);
    expect(categories[0].share).toBe(0.5);
    expect(categories[1].share).toBe(0.3);
    expect(categories[2].share).toBe(0.2);
  });

  it('maps totals into weekly buckets of the month', () => {
    const { buckets } = summarize(entries, 'month', now);
    expect(buckets.map(bucket => bucket.label)).toEqual([
      '1 Nov',
      '8 Nov',
      '15 Nov',
      '22 Nov',
      '29 Nov',
    ]);
    expect(buckets[0].income).toBe(2800);
    expect(buckets[0].expense).toBe(0);
    expect(buckets[1].income).toBe(200);
    expect(buckets[1].expense).toBe(48);
    expect(buckets[2].expense).toBe(12);
    expect(buckets[3].income + buckets[3].expense).toBe(0);
    expect(buckets[4].income + buckets[4].expense).toBe(0);
  });

  it('returns an empty summary without entries', () => {
    const summary = summarize([], 'month', now);
    expect(summary.isEmpty).toBe(true);
    expect(summary.net).toBe(0);
    expect(summary.percentOfIncome).toBeNull();
    expect(summary.topCategory).toBeNull();
    expect(summary.avgDailyExpense).toBe(0);
    expect(summary.buckets.every(bucket => bucket.income === 0 && bucket.expense === 0)).toBe(true);
  });
});

describe('buildInsight', () => {
  it('describes how much of the income was kept', () => {
    const summary = summarize(entries, 'month', now);
    expect(buildInsight(summary)).toEqual({ text: 'You kept 98% of your income', tone: 'positive' });
  });

  it('describes overspending', () => {
    const summary = summarize(
      [
        makeEntry('stipend', 'income', 100, 'Gift', 'Card', new Date(2026, 10, 3)),
        makeEntry('rent', 'expense', 720, 'Bills', 'Rent', new Date(2026, 10, 3)),
      ],
      'month',
      now,
    );
    expect(buildInsight(summary)).toEqual({
      text: 'You spent 620% more than you earned',
      tone: 'negative',
    });
  });

  it('reports missing income separately', () => {
    const summary = summarize([], 'month', now);
    expect(buildInsight(summary)).toEqual({ text: 'No income recorded yet', tone: 'neutral' });
  });
});

describe('totalsOf', () => {
  it('folds entries into a totals document', () => {
    expect(totalsOf(entries)).toEqual({
      income: 3000,
      expense: 780,
      entries: 6,
      categories: { Food: 18, Transport: 12, Bills: 720, Other: 30 },
    });
    expect(totalsOf([])).toEqual({ income: 0, expense: 0, entries: 0, categories: {} });
  });
});

describe('summarizeTotals', () => {
  const totals = (income: number, expense: number, count: number, categories: Record<string, number> = {}) => ({
    income,
    expense,
    entries: count,
    categories,
  });

  it('reproduces the entry summary of the month from day documents', () => {
    const daily = {
      '2026-11-02': totals(2800, 0, 1),
      '2026-11-10': totals(200, 0, 1),
      '2026-11-13': totals(0, 30, 1, { Unknown: 30 }),
      '2026-11-14': totals(0, 18, 1, { Food: 18 }),
      '2026-11-15': totals(0, 12, 1, { Transport: 12 }),
    };
    const summary = summarizeTotals({ daily, monthly: {} }, 'month', now);
    const fromEntries = summarize(entries.filter(entry => entry.date.getMonth() === 10), 'month', now);
    expect(summary).toMatchObject({ income: 3000, expense: 60, net: 2940, count: 5, percentOfIncome: 98, days: 15, avgDailyExpense: 4 });
    expect(summary.buckets).toEqual(fromEntries.buckets);
    expect(summary.categories).toEqual(fromEntries.categories);
    expect(summary.range).toEqual(fromEntries.range);
    expect(summary.topCategory).toEqual(fromEntries.topCategory);
  });

  it('keeps the whole week even when only some days have documents', () => {
    const summary = summarizeTotals({ daily: { '2026-11-15': totals(0, 12, 1, { Transport: 12 }) }, monthly: {} }, 'week', now);
    expect(summary.buckets.map(bucket => bucket.label)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(summary.buckets[0].expense).toBe(12);
    expect(summary.count).toBe(1);
  });

  it('combines whole months with the days of the current month for the year', () => {
    const monthly = { '2026-10': totals(0, 720, 1, { Bills: 720 }) };
    const daily = {
      '2026-11-14': totals(0, 18, 1, { Food: 18 }),
      '2026-11-15': totals(0, 12, 1, { Transport: 12 }),
    };
    const summary = summarizeTotals({ daily, monthly }, 'year', now);
    expect(summary.expense).toBe(750);
    expect(summary.count).toBe(3);
    expect(summary.buckets[9].expense).toBe(720);
    expect(summary.buckets[10].expense).toBe(30);
    expect(summary.categories.map(item => item.category.key)).toEqual(['Bills', 'Food', 'Transport']);
  });

  it('anchors all time on the earliest month and fits it into whole-month buckets', () => {
    const monthly = { '2024-03': totals(0, 100, 1), '2026-10': totals(0, 720, 1) };
    const summary = summarizeTotals({ daily: {}, monthly }, 'all', now);
    expect(summary.range.start.getFullYear()).toBe(2024);
    expect(summary.expense).toBe(820);
    expect(summary.buckets.length).toBeLessThanOrEqual(8);
    expect(summary.buckets[0].expense).toBe(100);
    expect(summary.buckets[summary.buckets.length - 1].expense).toBe(720);
    expect(summary.buckets.map(bucket => bucket.income + bucket.expense).reduce((a, b) => a + b, 0)).toBe(820);
  });

  it('returns an empty summary without documents', () => {
    const summary = summarizeTotals({ daily: {}, monthly: {} }, 'week', now);
    expect(summary.isEmpty).toBe(true);
    expect(summary.net).toBe(0);
    expect(summary.percentOfIncome).toBeNull();
    expect(summary.topCategory).toBeNull();
    expect(summary.buckets.every(bucket => bucket.income === 0 && bucket.expense === 0)).toBe(true);
  });
});
