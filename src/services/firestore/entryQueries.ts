import { getDocs, limit, orderBy, query, Timestamp, where } from '@react-native-firebase/firestore';
import type { Entry } from '@/models/entry';
import { toEntry, type RawEntry } from './converters';
import { entriesRef } from './refs';

export const INSIGHT_FETCH_LIMIT = 2000;

export async function fetchEntriesInRange(
  workspaceId: string,
  from: Date,
  to: Date,
  cap = INSIGHT_FETCH_LIMIT,
): Promise<{ entries: Entry[]; truncated: boolean }> {
  const snapshot = await getDocs(
    query(
      entriesRef(workspaceId),
      where('date', '>=', Timestamp.fromDate(from)),
      where('date', '<', Timestamp.fromDate(to)),
      orderBy('date', 'desc'),
      limit(cap + 1),
    ),
  );
  const docs = snapshot.docs;
  const truncated = docs.length > cap;
  const page = truncated ? docs.slice(0, cap) : docs;
  return {
    entries: page.map(document => toEntry(document.id, workspaceId, document.data() as RawEntry)),
    truncated,
  };
}
