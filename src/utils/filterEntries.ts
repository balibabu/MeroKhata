import { getCategory } from '@/data/categories';
import { formatMoney } from '@/lib/money';
import type { Entry, EntryType } from '@/models/entry';

export type TypeFilter = 'all' | EntryType;

export interface EntryFilter {
  type: TypeFilter;
  category: string;
  query: string;
}

export const defaultEntryFilter: EntryFilter = {
  type: 'all',
  category: 'all',
  query: '',
};

export function isFilterActive(filter: EntryFilter): boolean {
  return filter.type !== 'all' || filter.category !== 'all' || filter.query.trim() !== '';
}

export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

export function entryMatchesQuery(entry: Entry, normalizedQuery: string): boolean {
  if (!normalizedQuery) {
    return true;
  }
  const category = getCategory(entry.category, entry.type);
  const haystack = [entry.note, category.label, entry.category].join(' ').toLowerCase();
  if (haystack.includes(normalizedQuery)) {
    return true;
  }
  const digits = normalizedQuery.replace(/[^\d.]/g, '');
  return (
    digits.length > 0 &&
    (formatMoney(entry.amount, 'USD', { sign: 'none' }).includes(digits) ||
      String(entry.amount).includes(digits))
  );
}

export function filterEntries(entries: Entry[], filter: EntryFilter): Entry[] {
  const query = normalizeQuery(filter.query);
  return entries.filter(entry => {
    if (filter.type !== 'all' && entry.type !== filter.type) {
      return false;
    }
    if (filter.category !== 'all' && entry.category !== filter.category) {
      return false;
    }
    return entryMatchesQuery(entry, query);
  });
}

export function sumSigned(entries: Entry[]): number {
  return entries.reduce((total, entry) => total + (entry.type === 'income' ? entry.amount : -entry.amount), 0);
}
