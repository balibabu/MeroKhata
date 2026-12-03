import { dayKey, formatDayHeading } from '@/lib/dates';
import type { Entry } from '@/models/entry';

export interface EntryGroup {
  key: string;
  label: string;
  entries: Entry[];
}

export function compareEntries(a: Entry, b: Entry): number {
  if (b.date.getTime() !== a.date.getTime()) {
    return b.date.getTime() - a.date.getTime();
  }
  return b.createdAt.getTime() - a.createdAt.getTime();
}

export function sortEntriesDescending(entries: Entry[]): Entry[] {
  return [...entries].sort(compareEntries);
}

export function groupEntriesByDay(entries: Entry[], now: Date = new Date()): EntryGroup[] {
  const groups: EntryGroup[] = [];
  let current: EntryGroup | null = null;
  for (const entry of sortEntriesDescending(entries)) {
    const key = dayKey(entry.date);
    if (!current || current.key !== key) {
      current = { key, label: formatDayHeading(entry.date, now), entries: [] };
      groups.push(current);
    }
    current.entries.push(entry);
  }
  return groups;
}
