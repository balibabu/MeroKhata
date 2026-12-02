import type { Unsubscribe } from '@react-native-firebase/firestore';
import {
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from '@react-native-firebase/firestore';
import type { Entry, EntryInput, EntryType } from '@/models/entry';
import { db } from '@/lib/firebase';
import { toEntry, type RawEntry } from './converters';
import { entriesRef, entryRef, workspaceRef } from './workspaces';
import { trackWrite } from './writes';

const ENTRY_LIMIT = 2000;
const WRITE_LABEL = 'Entry';

export function observeEntries(
  workspaceId: string,
  onNext: (entries: Entry[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const q = query(entriesRef(workspaceId), orderBy('date', 'desc'), limit(ENTRY_LIMIT));
  return onSnapshot(
    q,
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

export async function addEntry(
  workspaceId: string,
  input: EntryInput,
  uid: string,
): Promise<string> {
  const ref = doc(entriesRef(workspaceId));
  const batch = writeBatch(db());
  batch.set(ref, { ...entryData(input, uid), createdAt: serverTimestamp() });
  batch.update(workspaceRef(workspaceId), statsUpdate(null, 0, input.type, input.amount, 1));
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
  trackWrite(WRITE_LABEL, batch.commit());
}

export async function deleteEntry(workspaceId: string, entry: Entry): Promise<void> {
  const batch = writeBatch(db());
  batch.delete(entryRef(workspaceId, entry.id));
  batch.update(
    workspaceRef(workspaceId),
    statsUpdate(entry.type, entry.amount, null, 0, -1),
  );
  trackWrite(WRITE_LABEL, batch.commit());
}
