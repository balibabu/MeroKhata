import type { DocumentReference, SetOptions, Unsubscribe } from '@react-native-firebase/firestore';
import {
  Timestamp,
  collection,
  doc,
  documentId,
  endAt,
  getDocFromCache,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  startAt,
  where,
} from '@react-native-firebase/firestore';
import { getCategory } from '@/data/categories';
import { addDays, addMonths, dayKey, fromDayKey, monthKey } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { getErrorCode } from '@/lib/errors';
import type { EntryType } from '@/models/entry';
import type { Totals } from '@/models/totals';
import { totalsOf } from '@/utils/aggregate';
import { toEntry, toNumber, type RawEntry } from './converters';
import { entriesRef, workspaceRef } from './refs';

export type TotalsLevel = 'days' | 'months';

export const TOTALS_VERSION = 2;

interface RawTotals extends Totals {
  version?: number;
}

export interface TotalsSnapshot extends Totals {
  built: boolean;
}

export function totalsCollection(workspaceId: string, level: TotalsLevel) {
  return collection(workspaceRef(workspaceId), level);
}

export function totalsRef(workspaceId: string, level: TotalsLevel, key: string): DocumentReference {
  return doc(totalsCollection(workspaceId, level), key);
}

export function totalsPeriod(level: TotalsLevel, key: string): { start: Date; end: Date } {
  const start = fromDayKey(level === 'days' ? key : `${key}-01`);
  if (!start) {
    throw new Error(`Invalid totals key: ${level}/${key}`);
  }
  return { start, end: level === 'days' ? addDays(start, 1) : addMonths(start, 1) };
}

export function toTotalsSnapshot(raw: RawTotals | undefined): TotalsSnapshot {
  return {
    income: toNumber(raw?.income),
    expense: toNumber(raw?.expense),
    categories: raw?.categories ?? {},
    entries: toNumber(raw?.entries),
    built: (raw?.version ?? 0) >= TOTALS_VERSION,
  };
}

export function observeTotals(
  workspaceId: string,
  level: TotalsLevel,
  from: string,
  to: string,
  onNext: (totals: Record<string, TotalsSnapshot>) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const q = query(
    totalsCollection(workspaceId, level),
    orderBy(documentId()),
    startAt(from),
    endAt(to),
  );
  return onSnapshot(
    q,
    snapshot =>
      onNext(
        Object.fromEntries(
          snapshot.docs.map(d => [d.id, toTotalsSnapshot(d.data() as RawTotals | undefined)]),
        ),
      ),
    onError,
  );
}

export interface Contribution {
  date: Date;
  type: EntryType;
  amount: number;
  category: string;
  sign: 1 | -1;
}

export function contributionOf(
  entry: { date: Date; type: EntryType; amount: number; category: string },
  sign: 1 | -1,
): Contribution {
  return {
    date: entry.date,
    type: entry.type,
    amount: entry.amount,
    category: getCategory(entry.category, entry.type).key,
    sign,
  };
}

interface Accumulator {
  income: number;
  expense: number;
  entries: number;
  categories: Map<string, number>;
}

function accumulate(contributions: Contribution[], level: TotalsLevel): Map<string, Accumulator> {
  const byKey = new Map<string, Accumulator>();
  for (const contribution of contributions) {
    const key = level === 'days' ? dayKey(contribution.date) : monthKey(contribution.date);
    const accumulator = byKey.get(key) ?? { income: 0, expense: 0, entries: 0, categories: new Map() };
    if (contribution.type === 'income') {
      accumulator.income += contribution.amount * contribution.sign;
    } else {
      accumulator.expense += contribution.amount * contribution.sign;
      const current = accumulator.categories.get(contribution.category) ?? 0;
      accumulator.categories.set(contribution.category, current + contribution.amount * contribution.sign);
    }
    accumulator.entries += contribution.sign;
    byKey.set(key, accumulator);
  }
  return byKey;
}

type Delta = ReturnType<typeof increment>;

export interface TotalsWrite {
  ref: DocumentReference;
  data: Record<string, Delta | Record<string, Delta>>;
  options: SetOptions;
}

function deltas(values: Record<string, number>): Record<string, Delta> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, amount]) => amount !== 0)
      .map(([key, amount]) => [key, increment(amount)]),
  );
}

export function totalsWrites(workspaceId: string, contributions: Contribution[]): TotalsWrite[] {
  const writes: TotalsWrite[] = [];
  (['days', 'months'] as TotalsLevel[]).forEach(level => {
    accumulate(contributions, level).forEach((accumulator, key) => {
      const data: Record<string, Delta | Record<string, Delta>> = deltas({
        income: accumulator.income,
        expense: accumulator.expense,
        entries: accumulator.entries,
      });
      const categories = deltas(Object.fromEntries(accumulator.categories));
      if (Object.keys(categories).length > 0) {
        data.categories = categories;
      }
      if (Object.keys(data).length === 0) {
        return;
      }
      writes.push({ ref: totalsRef(workspaceId, level, key), data, options: { merge: true } });
    });
  });
  return writes;
}

export async function buildTotals(workspaceId: string, level: TotalsLevel, key: string): Promise<boolean> {
  const ref = totalsRef(workspaceId, level, key);
  return runTransaction(db(), async transaction => {
    const snapshot = await transaction.get(ref);
    if (toTotalsSnapshot(snapshot.data() as RawTotals | undefined).built) {
      return false;
    }
    const { start, end } = totalsPeriod(level, key);
    const entries = await getEntriesBetween(workspaceId, start, end);
    transaction.set(ref, { ...totalsOf(entries), version: TOTALS_VERSION });
    return true;
  });
}

async function getEntriesBetween(workspaceId: string, start: Date, end: Date): Promise<ReturnType<typeof toEntry>[]> {
  const snapshot = await getDocs(
    query(
      entriesRef(workspaceId),
      where('date', '>=', Timestamp.fromDate(start)),
      where('date', '<', Timestamp.fromDate(end)),
    ),
  );
  return snapshot.docs.map(d => toEntry(d.id, workspaceId, d.data() as RawEntry));
}

const inflight = new Map<string, Promise<boolean>>();

export function ensureTotals(workspaceId: string, level: TotalsLevel, key: string): Promise<boolean> {
  const id = `${workspaceId}:${level}:${key}`;
  const existing = inflight.get(id);
  if (existing) {
    return existing;
  }
  const attempt = (async () => {
    try {
      if (await isBuiltInCache(workspaceId, level, key)) {
        return false;
      }
      return await buildTotals(workspaceId, level, key);
    } catch (error) {
      if (getErrorCode(error) !== 'firestore/unavailable') {
        console.warn(`[firestore] totals build for ${id} failed: ${getErrorCode(error) ?? 'unknown'}`);
      }
      return false;
    } finally {
      inflight.delete(id);
    }
  })();
  inflight.set(id, attempt);
  return attempt;
}

async function isBuiltInCache(workspaceId: string, level: TotalsLevel, key: string): Promise<boolean> {
  try {
    const cached = await getDocFromCache(totalsRef(workspaceId, level, key));
    return toTotalsSnapshot(cached.data() as RawTotals | undefined).built;
  } catch {
    return false;
  }
}
