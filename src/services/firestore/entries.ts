import type { QueryConstraint, Unsubscribe, WriteBatch } from '@react-native-firebase/firestore';
import {
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
import type { Entry, EntryInput, EntryType } from '@/models/entry';
import { db } from '@/lib/firebase';
import { toEntry, type RawEntry } from './converters';
import { entryRef, entriesRef, workspaceRef } from './refs';
import { contributionOf, totalsWrites, type Contribution } from './totals';
import { trackWrite } from './writes';

const FALLBACK_LIMIT = 2000;
const WRITE_LABEL = 'Entry';

export function observeEntriesInRange(
  workspaceId: string,
  from: Date | undefined,
  onNext: (entries: Entry[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const constraints: QueryConstraint[] = [];
  if (from) {
    constraints.push(where('date', '>=', Timestamp.fromDate(from)));
  }
  constraints.push(orderBy('date', 'desc'), limit(FALLBACK_LIMIT));
  return onSnapshot(
    query(entriesRef(workspaceId), ...constraints),
    snapshot => onNext(snapshot.docs.map(d => toEntry(d.id, workspaceId, d.data() as RawEntry))),
    onError,
  );
}

interface StatsUpdate {
  'stats.income': ReturnType<typeof increment>;
  'stats.expense': ReturnType<typeof increment>;
  'stats.balance': ReturnType<typeof increment>;
  'stats.entries'?: ReturnType<typeof increment>;
}

function statsUpdate(
  oldType: EntryType | null,
  oldAmount: number,
  newType: EntryType | null,
  newAmount: number,
  entryDelta: number,
): StatsUpdate {
  const oldIncome = oldType === 'income' ? oldAmount : 0;
  const oldExpense = oldType === 'expense' ? oldAmount : 0;
  const newIncome = newType === 'income' ? newAmount : 0;
  const newExpense = newType === 'expense' ? newAmount : 0;
  const incomeDelta = newIncome - oldIncome;
  const expenseDelta = newExpense - oldExpense;
  return {
    'stats.income': increment(incomeDelta),
    'stats.expense': increment(expenseDelta),
    'stats.balance': increment(incomeDelta - expenseDelta),
    'stats.entries': increment(entryDelta),
  };
}

function entryData(input: EntryInput, uid: string) {
  return {
    type: input.type,
    amount: input.amount,
    category: input.category,
    note: input.note.trim(),
    date: Timestamp.fromDate(input.date),
    createdBy: uid,
    updatedAt: serverTimestamp(),
  };
}

function applyTotals(batch: WriteBatch, workspaceId: string, contributions: Contribution[]): void {
  totalsWrites(workspaceId, contributions).forEach(write => batch.set(write.ref, write.data, write.options));
}

export async function addEntry(
  workspaceId: string,
  input: EntryInput,
  uid: string,
): Promise<string> {
  const ref = doc(entriesRef(workspaceId));
  const batch = writeBatch(db());
  batch.set(ref, { ...entryData(input, uid), createdAt: serverTimestamp() });
  batch.update(workspaceRef(workspaceId), statsUpdate(null, 0, input.type, input.amount, 1));
  applyTotals(batch, workspaceId, [contributionOf(input, 1)]);
  trackWrite(WRITE_LABEL, batch.commit());
  return ref.id;
}

export async function updateEntry(
  workspaceId: string,
  entry: Entry,
  input: EntryInput,
): Promise<void> {
  const batch = writeBatch(db());
  batch.update(entryRef(workspaceId, entry.id), entryData(input, entry.createdBy));
  batch.update(
    workspaceRef(workspaceId),
    statsUpdate(entry.type, entry.amount, input.type, input.amount, 0),
  );
  applyTotals(batch, workspaceId, [contributionOf(entry, -1), contributionOf(input, 1)]);
  trackWrite(WRITE_LABEL, batch.commit());
}

export async function deleteEntry(workspaceId: string, entry: Entry): Promise<void> {
  const batch = writeBatch(db());
  batch.delete(entryRef(workspaceId, entry.id));
  batch.update(
    workspaceRef(workspaceId),
    statsUpdate(entry.type, entry.amount, null, 0, -1),
  );
  applyTotals(batch, workspaceId, [contributionOf(entry, -1)]);
  trackWrite(WRITE_LABEL, batch.commit());
}
