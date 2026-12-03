import { getCategory } from '@/data/categories';
import { dayKey, daysBetween, monthKey, weekdayNames } from '@/lib/dates';
import { round2 } from '@/lib/money';
import type { Entry, EntryType } from '@/models/entry';
import { entryMatchesQuery, normalizeQuery } from '@/utils/filterEntries';
import { sortEntriesDescending } from '@/utils/groupEntries';

export interface MemberRef {
  name: string;
  role: string;
}

export type MemberRefs = Record<string, MemberRef>;

export interface EntryFacts {
  id: string;
  date: string;
  type: EntryType;
  amount: number;
  category: string;
  note: string;
  by: string;
}

export interface CategoryFacts {
  key: string;
  total: number;
  count: number;
  share: number;
}

export interface MemberFacts {
  name: string;
  role: string;
  income: number;
  expense: number;
  count: number;
}

export interface PeriodFacts {
  key: string;
  income: number;
  expense: number;
  count: number;
}

export interface WeekdayFacts {
  weekday: string;
  expense: number;
  count: number;
}

export interface RangeInsights {
  from: string;
  to: string;
  days: number;
  count: number;
  incomeCount: number;
  expenseCount: number;
  income: number;
  expense: number;
  net: number;
  avgDailyExpense: number;
  categories: CategoryFacts[];
  incomeCategories: CategoryFacts[];
  byMember: MemberFacts[];
  byMonth: PeriodFacts[];
  byDay: PeriodFacts[] | null;
  byWeekday: WeekdayFacts[];
  largestExpenses: EntryFacts[];
}

export interface EntrySelection {
  type?: EntryType;
  category?: string;
  text?: string;
  limit?: number;
}

export const DAILY_BREAKDOWN_MAX_DAYS = 62;
export const LARGEST_EXPENSES = 5;
export const DEFAULT_SELECTION_LIMIT = 20;
export const MAX_SELECTION_LIMIT = 50;

const UNKNOWN_MEMBER = 'Someone';

export function toEntryFacts(entry: Entry, members: MemberRefs): EntryFacts {
  return {
    id: entry.id,
    date: dayKey(entry.date),
    type: entry.type,
    amount: entry.amount,
    category: entry.category,
    note: entry.note,
    by: members[entry.createdBy]?.name ?? UNKNOWN_MEMBER,
  };
}

function shareOf(total: number, part: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 1000 : 0;
}

function categoryFacts(totals: Map<string, { total: number; count: number }>, overall: number): CategoryFacts[] {
  return [...totals.entries()]
    .map(([key, value]) => ({ key, total: round2(value.total), count: value.count, share: shareOf(overall, value.total) }))
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
}

function periodFacts(totals: Map<string, PeriodFacts>): PeriodFacts[] {
  return [...totals.values()]
    .map(facts => ({ ...facts, income: round2(facts.income), expense: round2(facts.expense) }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

export function summarizeRange(entries: Entry[], range: { from: Date; to: Date }, members: MemberRefs): RangeInsights {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  const expenseByCategory = new Map<string, { total: number; count: number }>();
  const incomeByCategory = new Map<string, { total: number; count: number }>();
  const byMember = new Map<string, MemberFacts>();
  const byMonth = new Map<string, PeriodFacts>();
  const byDay = new Map<string, PeriodFacts>();
  const weekdays = weekdayNames.map(name => ({ weekday: name, expense: 0, count: 0 }));
  const expenses: Entry[] = [];

  const bumpCategory = (totals: Map<string, { total: number; count: number }>, key: string, amount: number) => {
    const current = totals.get(key) ?? { total: 0, count: 0 };
    current.total += amount;
    current.count += 1;
    totals.set(key, current);
  };

  for (const entry of entries) {
    if (entry.date < range.from || entry.date >= range.to) {
      continue;
    }
    const amount = entry.amount;
    const member = byMember.get(entry.createdBy) ?? {
      name: members[entry.createdBy]?.name ?? UNKNOWN_MEMBER,
      role: members[entry.createdBy]?.role ?? 'member',
      income: 0,
      expense: 0,
      count: 0,
    };
    member.count += 1;
    const month = monthKey(entry.date);
    const monthFacts = byMonth.get(month) ?? { key: month, income: 0, expense: 0, count: 0 };
    monthFacts.count += 1;
    const day = dayKey(entry.date);
    const dayFacts = byDay.get(day) ?? { key: day, income: 0, expense: 0, count: 0 };
    dayFacts.count += 1;
    if (entry.type === 'income') {
      income += amount;
      incomeCount += 1;
      member.income += amount;
      monthFacts.income += amount;
      dayFacts.income += amount;
      bumpCategory(incomeByCategory, getCategory(entry.category, 'income').key, amount);
    } else {
      expense += amount;
      expenseCount += 1;
      member.expense += amount;
      monthFacts.expense += amount;
      dayFacts.expense += amount;
      weekdays[entry.date.getDay()].expense += amount;
      weekdays[entry.date.getDay()].count += 1;
      bumpCategory(expenseByCategory, getCategory(entry.category, 'expense').key, amount);
      expenses.push(entry);
    }
    byMember.set(entry.createdBy, member);
    byMonth.set(month, monthFacts);
    byDay.set(day, dayFacts);
  }

  const days = Math.max(1, daysBetween(range.from, range.to));
  const totalExpense = round2(expense);
  const totalIncome = round2(income);
  const largestExpenses = sortEntriesDescending(expenses)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, LARGEST_EXPENSES)
    .map(entry => toEntryFacts(entry, members));

  return {
    from: dayKey(range.from),
    to: dayKey(new Date(range.to.getTime() - 1)),
    days,
    count: incomeCount + expenseCount,
    incomeCount,
    expenseCount,
    income: totalIncome,
    expense: totalExpense,
    net: round2(totalIncome - totalExpense),
    avgDailyExpense: round2(totalExpense / days),
    categories: categoryFacts(expenseByCategory, totalExpense),
    incomeCategories: categoryFacts(incomeByCategory, totalIncome),
    byMember: [...byMember.values()]
      .map(member => ({
        ...member,
        income: round2(member.income),
        expense: round2(member.expense),
      }))
      .sort((a, b) => b.expense - a.expense || b.income - a.income || a.name.localeCompare(b.name)),
    byMonth: periodFacts(byMonth),
    byDay: days <= DAILY_BREAKDOWN_MAX_DAYS ? periodFacts(byDay) : null,
    byWeekday: weekdays
      .map(facts => ({ ...facts, expense: round2(facts.expense) }))
      .sort((a, b) => b.expense - a.expense || weekdayNames.indexOf(a.weekday) - weekdayNames.indexOf(b.weekday)),
    largestExpenses,
  };
}

function matchesCategory(entry: Entry, wanted: string): boolean {
  const needle = wanted.trim().toLowerCase();
  return (
    needle === '' ||
    entry.category.toLowerCase() === needle ||
    getCategory(entry.category, entry.type).label.toLowerCase() === needle
  );
}

export function selectEntries(entries: Entry[], selection: EntrySelection): { total: number; entries: Entry[] } {
  const text = normalizeQuery(selection.text ?? '');
  const matches = sortEntriesDescending(entries).filter(
    entry =>
      (!selection.type || entry.type === selection.type) &&
      matchesCategory(entry, selection.category ?? '') &&
      entryMatchesQuery(entry, text),
  );
  const requested = typeof selection.limit === 'number' && Number.isFinite(selection.limit) ? Math.floor(selection.limit) : DEFAULT_SELECTION_LIMIT;
  const limit = Math.min(MAX_SELECTION_LIMIT, Math.max(1, requested));
  return { total: matches.length, entries: matches.slice(0, limit) };
}
