import type { Entry } from '@/models/entry';
import { defaultEntryFilter, entryMatchesQuery, filterEntries, isFilterActive, normalizeQuery, sumSigned } from '@/utils/filterEntries';
import { groupEntriesByDay, sortEntriesDescending } from '@/utils/groupEntries';

const now = new Date(2026, 10, 15, 14, 30);

function makeEntry(id: string, type: Entry['type'], amount: number, category: string, note: string, date: Date): Entry {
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
  makeEntry('a', 'expense', 18, 'Food', 'Lunch', new Date(2026, 10, 15, 12)),
  makeEntry('b', 'income', 2800, 'Salary', 'Monthly pay', new Date(2026, 10, 14, 9)),
  makeEntry('c', 'expense', 12, 'Transport', 'Taxi', new Date(2026, 10, 14, 18)),
  makeEntry('d', 'expense', 4200, 'Shopping', 'Headphones', new Date(2026, 9, 28)),
];

describe('filterEntries', () => {
  it('passes everything through the default filter', () => {
    expect(filterEntries(entries, defaultEntryFilter)).toHaveLength(4);
  });

  it('filters by type', () => {
    const income = filterEntries(entries, { ...defaultEntryFilter, type: 'income' });
    expect(income.map(entry => entry.id)).toEqual(['b']);
  });

  it('filters by category', () => {
    const food = filterEntries(entries, { ...defaultEntryFilter, category: 'Food' });
    expect(food.map(entry => entry.id)).toEqual(['a']);
  });

  it('combines type and category', () => {
    const result = filterEntries(entries, { type: 'expense', category: 'Transport', query: '' });
    expect(result.map(entry => entry.id)).toEqual(['c']);
  });

  it('matches notes, category labels and amounts case-insensitively', () => {
    expect(filterEntries(entries, { ...defaultEntryFilter, query: 'HEADPHONES' }).map(e => e.id)).toEqual(['d']);
    expect(filterEntries(entries, { ...defaultEntryFilter, query: 'food' }).map(e => e.id)).toEqual(['a']);
    expect(filterEntries(entries, { ...defaultEntryFilter, query: '2,800' }).map(e => e.id)).toEqual(['b']);
    expect(filterEntries(entries, { ...defaultEntryFilter, query: 'zzz' })).toEqual([]);
  });

  it('trims and lowercases queries', () => {
    expect(normalizeQuery('  Lunch ')).toBe('lunch');
    expect(entryMatchesQuery(entries[0], 'lunch')).toBe(true);
    expect(entryMatchesQuery(entries[0], '')).toBe(true);
  });

  it('knows when a filter narrows the list', () => {
    expect(isFilterActive(defaultEntryFilter)).toBe(false);
    expect(isFilterActive({ ...defaultEntryFilter, query: '   ' })).toBe(false);
    expect(isFilterActive({ ...defaultEntryFilter, query: 'lunch' })).toBe(true);
    expect(isFilterActive({ ...defaultEntryFilter, type: 'income' })).toBe(true);
    expect(isFilterActive({ ...defaultEntryFilter, category: 'Food' })).toBe(true);
  });
});

describe('sumSigned', () => {
  it('adds income and subtracts expenses', () => {
    expect(sumSigned(entries)).toBe(2800 - 18 - 12 - 4200);
    expect(sumSigned([])).toBe(0);
  });
});

describe('sortEntriesDescending', () => {
  it('sorts by date then creation time without mutating the input', () => {
    const sorted = sortEntriesDescending(entries);
    expect(sorted.map(entry => entry.id)).toEqual(['a', 'c', 'b', 'd']);
    expect(entries.map(entry => entry.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('groupEntriesByDay', () => {
  it('groups consecutive entries under day headings', () => {
    const groups = groupEntriesByDay(entries, now);
    expect(groups.map(group => group.label)).toEqual(['Today', 'Yesterday', 'Wed, 28 Oct']);
    expect(groups[0].entries.map(entry => entry.id)).toEqual(['a']);
    expect(groups[1].entries.map(entry => entry.id)).toEqual(['c', 'b']);
  });

  it('returns nothing for empty input', () => {
    expect(groupEntriesByDay([], now)).toEqual([]);
  });
});
