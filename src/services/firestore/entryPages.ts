import type { DocumentData, QueryConstraint, QueryDocumentSnapshot, Unsubscribe } from '@react-native-firebase/firestore';
import { endAt, limit, onSnapshot, orderBy, query, startAt, where, Timestamp } from '@react-native-firebase/firestore';
import { addDays } from '@/lib/dates';
import type { Entry } from '@/models/entry';
import type { DateRange } from '@/utils/dateRange';
import { toEntry, type RawEntry } from './converters';
import { entriesRef } from './refs';

export const ENTRY_PAGE_SIZE = 50;

export interface EntryPageItem {
  snapshot: QueryDocumentSnapshot<DocumentData>;
  entry: Entry;
}

type ItemsListener = (items: EntryPageItem[]) => void;
type ErrorListener = (error: unknown) => void;

export function pageLimit(page: number): number {
  return page === 0 ? ENTRY_PAGE_SIZE : ENTRY_PAGE_SIZE + 1;
}

export function comparePageItems(a: EntryPageItem, b: EntryPageItem): number {
  const byDate = b.entry.date.getTime() - a.entry.date.getTime();
  if (byDate !== 0) {
    return byDate;
  }
  if (a.entry.id === b.entry.id) {
    return 0;
  }
  return a.entry.id < b.entry.id ? 1 : -1;
}

export function dateRangeConstraints(range: DateRange | null): QueryConstraint[] {
  if (!range) {
    return [];
  }
  const constraints: QueryConstraint[] = [];
  if (range.from) {
    constraints.push(where('date', '>=', Timestamp.fromDate(range.from)));
  }
  if (range.to) {
    constraints.push(where('date', '<', Timestamp.fromDate(addDays(range.to, 1))));
  }
  return constraints;
}

function toItems(workspaceId: string, snapshot: { docs: QueryDocumentSnapshot<DocumentData>[] }): EntryPageItem[] {
  return snapshot.docs.map(d => ({ snapshot: d, entry: toEntry(d.id, workspaceId, d.data() as RawEntry) }));
}

export function observeEntryPage(
  workspaceId: string,
  page: number,
  anchor: EntryPageItem | null,
  onNext: ItemsListener,
  onError?: ErrorListener,
  range: DateRange | null = null,
): Unsubscribe {
  const constraints: QueryConstraint[] = [];
  if (anchor) {
    constraints.push(startAt(anchor.snapshot));
  }
  constraints.push(limit(pageLimit(page)));
  const target = query(
    entriesRef(workspaceId),
    orderBy('date', 'desc'),
    ...dateRangeConstraints(range),
    ...constraints,
  );
  return onSnapshot(
    target,
    snapshot => onNext(toItems(workspaceId, snapshot)),
    onError,
  );
}

export function observeEntryGap(
  workspaceId: string,
  from: EntryPageItem,
  to: EntryPageItem,
  onNext: ItemsListener,
  onError?: ErrorListener,
): Unsubscribe {
  const target = query(
    entriesRef(workspaceId),
    orderBy('date', 'desc'),
    startAt(from.snapshot),
    endAt(to.snapshot),
  );
  return onSnapshot(
    target,
    snapshot => onNext(toItems(workspaceId, snapshot)),
    onError,
  );
}
