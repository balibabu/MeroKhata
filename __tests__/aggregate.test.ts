import type { Entry } from '@/models/entry';
import { buildInsight, getEarliestDate, summarize } from '@/utils/aggregate';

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

  it('excludes entries outside the period', () => {
    const week = summarize(entries, 'week', now);
    expect(week.count).toBe(4);
    expect(week.income).toBe(200);
    expect(week.expense).toBe(60);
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
    expect(summarize(entries, 'month', now).avgDailyExpense).toBe(2);
    expect(summarize(entries, 'week', now).avgDailyExpense).toBe(8.57);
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

  it('maps totals into buckets', () => {
    const { buckets } = summarize(entries, 'week', now);
    expect(buckets).toHaveLength(7);
    expect(buckets[6].expense).toBe(12);
    expect(buckets[5].expense).toBe(18);
    expect(buckets[4].expense).toBe(30);
    expect(buckets[1].income).toBe(200);
    expect(buckets[1].expense).toBe(0);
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
