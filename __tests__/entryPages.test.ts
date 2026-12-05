import { onSnapshot, query, startAt } from '@react-native-firebase/firestore';
import type { Entry } from '@/models/entry';
import {
  comparePageItems,
  observeEntryGap,
  observeEntryPage,
  pageLimit,
  type EntryPageItem,
} from '@/services/firestore/entryPages';

function item(id: string, date: Date, createdAt = date): EntryPageItem {
  const entry: Entry = {
    id,
    workspaceId: 'ws-1',
    type: 'expense',
    amount: 10,
    category: 'Food',
    note: '',
    date,
    createdBy: 'u1',
    createdAt,
    updatedAt: date,
  };
  return { snapshot: { id } as unknown as EntryPageItem['snapshot'], entry };
}

beforeEach(() => {
  (query as jest.Mock).mockReset().mockImplementation((...args) => ({ constraints: args }));
  (onSnapshot as jest.Mock).mockReset().mockImplementation((_target, onNext) => {
    onNext({ docs: [] });
    return () => {};
  });
});

describe('pageLimit', () => {
  it('asks for one extra document on every page after the first so the overlap is visible', () => {
    expect(pageLimit(0)).toBe(50);
    expect(pageLimit(1)).toBe(51);
    expect(pageLimit(7)).toBe(51);
  });
});

describe('observeEntryPage', () => {
  it('loads the newest page with only an order and a limit', () => {
    const onNext = jest.fn();
    observeEntryPage('ws-1', 0, null, onNext);
    expect((query as jest.Mock).mock.calls[0]).toEqual([
      expect.objectContaining({ path: 'db/workspaces/ws-1/entries' }),
      { orderBy: ['date', 'desc'] },
      { limit: 50 },
    ]);
    expect(startAt).not.toHaveBeenCalled();
  });

  it('starts every later page at the previous page tail', () => {
    const anchor = item('a50', new Date(2026, 10, 2));
    observeEntryPage('ws-1', 2, anchor, jest.fn());
    expect((query as jest.Mock).mock.calls[0]).toEqual([
      expect.objectContaining({ path: 'db/workspaces/ws-1/entries' }),
      { orderBy: ['date', 'desc'] },
      { startAt: [anchor.snapshot] },
      { limit: 51 },
    ]);
  });

  it('narrows every page to the date range, ending the last day exclusively', () => {
    const from = new Date(2026, 9, 1);
    const to = new Date(2026, 9, 31);
    observeEntryPage('ws-1', 0, null, jest.fn(), undefined, { from, to });
    observeEntryPage('ws-1', 1, item('a50', new Date(2026, 10, 2)), jest.fn(), undefined, { from, to });
    expect((query as jest.Mock).mock.calls[0]).toEqual([
      expect.objectContaining({ path: 'db/workspaces/ws-1/entries' }),
      { orderBy: ['date', 'desc'] },
      { where: ['date', '>=', from] },
      { where: ['date', '<', new Date(2026, 10, 1)] },
      { limit: 50 },
    ]);
    expect((query as jest.Mock).mock.calls[1]).toEqual([
      expect.objectContaining({ path: 'db/workspaces/ws-1/entries' }),
      { orderBy: ['date', 'desc'] },
      { where: ['date', '>=', from] },
      { where: ['date', '<', new Date(2026, 10, 1)] },
      { startAt: [expect.anything()] },
      { limit: 51 },
    ]);
  });

  it('adds only the bounds a one-sided range has', () => {
    const to = new Date(2026, 9, 31);
    observeEntryPage('ws-1', 0, null, jest.fn(), undefined, { from: null, to });
    expect((query as jest.Mock).mock.calls[0]).toEqual([
      expect.objectContaining({ path: 'db/workspaces/ws-1/entries' }),
      { orderBy: ['date', 'desc'] },
      { where: ['date', '<', new Date(2026, 10, 1)] },
      { limit: 50 },
    ]);
  });

  it('converts the documents into entries', () => {
    let received: EntryPageItem[] = [];
    const date = new Date(2026, 10, 2);
    (onSnapshot as jest.Mock).mockImplementation((_target, onNext) => {
      onNext({
        docs: [
          { id: 'e1', data: () => ({ type: 'income', amount: 5, category: 'Salary', note: 'Pay', date, createdBy: 'u1' }) },
        ],
      });
      return () => {};
    });
    observeEntryPage('ws-1', 0, null, items => {
      received = items;
    });
    expect(received).toHaveLength(1);
    expect(received[0].entry).toMatchObject({ id: 'e1', workspaceId: 'ws-1', type: 'income', amount: 5, note: 'Pay' });
    expect(received[0].snapshot.id).toBe('e1');
  });
});

describe('observeEntryGap', () => {
  it('listens to the inclusive range between two documents', () => {
    const from = item('a49', new Date(2026, 10, 2));
    const to = item('a50', new Date(2026, 10, 1));
    observeEntryGap('ws-1', from, to, jest.fn());
    expect((query as jest.Mock).mock.calls[0]).toEqual([
      expect.objectContaining({ path: 'db/workspaces/ws-1/entries' }),
      { orderBy: ['date', 'desc'] },
      { startAt: [from.snapshot] },
      { endAt: [to.snapshot] },
    ]);
  });
});

describe('comparePageItems', () => {
  it('orders by date and then by descending id like the query does', () => {
    const older = item('zz', new Date(2026, 10, 1));
    const newer = item('aa', new Date(2026, 10, 2));
    const sameDayNewer = item('b', new Date(2026, 10, 2));
    const sameDayOlder = item('a', new Date(2026, 10, 2));
    expect(comparePageItems(newer, older)).toBeLessThan(0);
    expect(comparePageItems(older, newer)).toBeGreaterThan(0);
    expect(comparePageItems(sameDayNewer, sameDayOlder)).toBeLessThan(0);
    expect(comparePageItems(sameDayOlder, sameDayNewer)).toBeGreaterThan(0);
    expect(comparePageItems(newer, newer)).toBe(0);
  });
});
