import type { Entry, EntryType } from '@/models/entry';
import { selectEntries, summarizeRange, toEntryFacts } from '@/utils/entryInsights';

function entry(id: string, type: EntryType, amount: number, category: string, note: string, date: Date, by = 'u1'): Entry {
  return { id, workspaceId: 'ws', type, amount, category, note, date, createdBy: by, createdAt: date, updatedAt: date };
}

const december = new Date(2026, 11, 1);
const january = new Date(2027, 0, 1);

const entries: Entry[] = [
  entry('salary', 'income', 60000, 'Salary', 'December pay', new Date(2026, 11, 1, 9)),
  entry('groceries', 'expense', 4200, 'Food', 'Groceries', new Date(2026, 11, 1, 18, 5)),
  entry('taxi', 'expense', 350, 'Transport', 'Taxi', new Date(2026, 11, 2, 9, 15)),
  entry('power', 'expense', 1800, 'Bills', 'Electricity', new Date(2026, 11, 2, 11), 'u2'),
  entry('momo', 'expense', 1200, 'Food', 'Momo', new Date(2026, 11, 2, 19, 30), 'u2'),
  entry('jacket', 'expense', 2500, 'Shopping', 'Jacket', new Date(2026, 11, 3, 14)),
  entry('outside', 'expense', 999, 'Food', 'Last month', new Date(2026, 10, 30)),
];

const members = { u1: { name: 'Ram', role: 'owner' }, u2: { name: 'Sita', role: 'member' } };

describe('summarizeRange', () => {
  const insights = summarizeRange(entries, { from: december, to: january }, members);

  it('totals only the entries inside the range', () => {
    expect(insights).toMatchObject({ from: '2026-12-01', to: '2026-12-31', days: 31, count: 6, incomeCount: 1, expenseCount: 5 });
    expect(insights.income).toBe(60000);
    expect(insights.expense).toBe(10050);
    expect(insights.net).toBe(49950);
    expect(insights.avgDailyExpense).toBe(324.19);
  });

  it('breaks expenses down by category with shares, sorted by total', () => {
    expect(insights.categories).toEqual([
      { key: 'Food', total: 5400, count: 2, share: 0.537 },
      { key: 'Shopping', total: 2500, count: 1, share: 0.249 },
      { key: 'Bills', total: 1800, count: 1, share: 0.179 },
      { key: 'Transport', total: 350, count: 1, share: 0.035 },
    ]);
    expect(insights.incomeCategories).toEqual([{ key: 'Salary', total: 60000, count: 1, share: 1 }]);
  });

  it('attributes spending to members and periods', () => {
    expect(insights.byMember).toEqual([
      { name: 'Ram', role: 'owner', income: 60000, expense: 7050, count: 4 },
      { name: 'Sita', role: 'member', income: 0, expense: 3000, count: 2 },
    ]);
    expect(insights.byMonth).toEqual([{ key: '2026-12', income: 60000, expense: 10050, count: 6 }]);
    expect(insights.byDay?.map(day => [day.key, day.expense])).toEqual([
      ['2026-12-01', 4200],
      ['2026-12-02', 3350],
      ['2026-12-03', 2500],
    ]);
    expect(insights.byWeekday[0]).toEqual({ weekday: 'Tue', expense: 4200, count: 1 });
    expect(insights.byWeekday).toHaveLength(7);
  });

  it('lists the largest expenses without notes leaking uids', () => {
    expect(insights.largestExpenses.map(facts => [facts.id, facts.amount, facts.by])).toEqual([
      ['groceries', 4200, 'Ram'],
      ['jacket', 2500, 'Ram'],
      ['power', 1800, 'Sita'],
      ['momo', 1200, 'Sita'],
      ['taxi', 350, 'Ram'],
    ]);
  });

  it('drops the daily breakdown for long ranges and handles empty input', () => {
    const year = summarizeRange(entries, { from: new Date(2026, 0, 1), to: january }, members);
    expect(year.byDay).toBeNull();
    expect(year.days).toBe(365);
    const empty = summarizeRange([], { from: december, to: december }, members);
    expect(empty).toMatchObject({ days: 1, count: 0, income: 0, expense: 0, net: 0, avgDailyExpense: 0, categories: [], byDay: [], largestExpenses: [] });
  });

  it('names unknown members neutrally', () => {
    expect(toEntryFacts(entry('x', 'expense', 1, 'Food', '', new Date(2026, 11, 3), 'gone'), members).by).toBe('Someone');
  });
});

describe('selectEntries', () => {
  it('filters by type, category (key or label) and free text, newest first', () => {
    expect(selectEntries(entries, { type: 'income' }).entries.map(e => e.id)).toEqual(['salary']);
    expect(selectEntries(entries, { category: 'food' }).entries.map(e => e.id)).toEqual(['momo', 'groceries', 'outside']);
    expect(selectEntries(entries, { text: 'JACKET' }).entries.map(e => e.id)).toEqual(['jacket']);
    expect(selectEntries(entries, { type: 'expense', text: 'mom' }).entries.map(e => e.id)).toEqual(['momo']);
    expect(selectEntries(entries, {}).entries.map(e => e.id)[0]).toBe('jacket');
  });

  it('clamps the limit and reports the true match count', () => {
    expect(selectEntries(entries, { type: 'expense' })).toMatchObject({ total: 6, entries: expect.any(Array) });
    expect(selectEntries(entries, { type: 'expense' }).entries).toHaveLength(6);
    expect(selectEntries(entries, { type: 'expense', limit: 2 })).toMatchObject({ total: 6 });
    expect(selectEntries(entries, { type: 'expense', limit: 2 }).entries).toHaveLength(2);
    expect(selectEntries(entries, { limit: 500 }).entries).toHaveLength(7);
    expect(selectEntries([], { limit: 0 }).entries).toEqual([]);
  });
});
