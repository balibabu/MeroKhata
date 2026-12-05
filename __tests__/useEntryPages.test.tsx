import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import type { Entry } from '@/models/entry';
import type { EntryPageItem } from '@/services/firestore/entryPages';
import { useEntryPages, type EntryPages } from '@/state/useEntryPages';
import type { DateRange } from '@/utils/dateRange';

const mockObservePage = jest.fn();
const mockObserveGap = jest.fn();

jest.mock('@/services/firestore/entryPages', () => ({
  ...jest.requireActual('@/services/firestore/entryPages'),
  observeEntryPage: (...args: unknown[]) => mockObservePage(...args),
  observeEntryGap: (...args: unknown[]) => mockObserveGap(...args),
}));

type ItemsListener = (items: EntryPageItem[]) => void;
type ErrorListener = (error: unknown) => void;

interface Subscription {
  workspaceId: string;
  page: number;
  anchor: EntryPageItem | null;
  onNext: ItemsListener;
  onError: ErrorListener;
  range: DateRange | null;
  unsubscribe: jest.Mock;
}

interface GapSubscription {
  workspaceId: string;
  from: EntryPageItem;
  to: EntryPageItem;
  onNext: ItemsListener;
  unsubscribe: jest.Mock;
}

const subscriptions: Subscription[] = [];
const gaps: GapSubscription[] = [];
let current!: EntryPages;

function Probe({ workspaceId, range = null }: { workspaceId: string | null; range?: DateRange | null }) {
  current = useEntryPages(workspaceId, range);
  return null;
}

function item(id: string, day: number): EntryPageItem {
  const date = new Date(2026, 10, day, 12);
  const entry: Entry = {
    id,
    workspaceId: 'ws-1',
    type: 'expense',
    amount: 10,
    category: 'Food',
    note: '',
    date,
    createdBy: 'u1',
    createdAt: date,
    updatedAt: date,
  };
  return { snapshot: { id } as unknown as EntryPageItem['snapshot'], entry };
}

function pageItems(prefix: string, count: number, firstDay: number): EntryPageItem[] {
  return Array.from({ length: count }, (_, index) => item(`${prefix}-${index}`, firstDay - index));
}

const act = (fn: () => void) => ReactTestRenderer.act(fn);

function render(workspaceId: string | null, range: DateRange | null = null) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(<Probe workspaceId={workspaceId} range={range} />);
  });
  return renderer;
}

function ids(): string[] {
  return current.entries.map(entry => entry.id);
}

beforeEach(() => {
  subscriptions.length = 0;
  gaps.length = 0;
  mockObservePage.mockReset().mockImplementation((workspaceId, page, anchor, onNext, onError, range) => {
    const subscription: Subscription = { workspaceId, page, anchor, onNext, onError, range, unsubscribe: jest.fn() };
    subscriptions.push(subscription);
    return subscription.unsubscribe;
  });
  mockObserveGap.mockReset().mockImplementation((workspaceId, from, to, onNext) => {
    const gap: GapSubscription = { workspaceId, from, to, onNext, unsubscribe: jest.fn() };
    gaps.push(gap);
    return gap.unsubscribe;
  });
});

describe('useEntryPages', () => {
  it('stays idle without a workspace', () => {
    const renderer = render(null);
    expect(current.status).toBe('idle');
    expect(current.entries).toEqual([]);
    expect(mockObservePage).not.toHaveBeenCalled();
    act(() => renderer.unmount());
  });

  it('shows the newest page first and keeps older pages live without duplicates', () => {
    const renderer = render('ws-1');
    expect(current.status).toBe('loading');
    act(() => current.loadMore());
    expect(subscriptions).toHaveLength(1);

    const first = pageItems('p0', 50, 20);
    act(() => subscriptions[0].onNext(first));
    expect(current.status).toBe('ready');
    expect(ids()).toHaveLength(50);
    expect(ids()[0]).toBe('p0-0');
    expect(current.hasMore).toBe(true);

    act(() => current.loadMore());
    expect(subscriptions).toHaveLength(2);
    expect(subscriptions[1].page).toBe(1);
    expect(subscriptions[1].anchor?.entry.id).toBe('p0-49');
    expect(current.loadingMore).toBe(true);

    const second = [first[49], ...pageItems('p1', 50, -30)];
    act(() => subscriptions[1].onNext(second));
    expect(current.loadingMore).toBe(false);
    expect(ids()).toHaveLength(100);
    expect(ids().filter(id => id === 'p0-49')).toHaveLength(1);
    expect(ids()[49]).toBe('p0-49');
    expect(ids()[50]).toBe('p1-0');
    expect(current.hasMore).toBe(true);

    act(() => current.loadMore());
    act(() => subscriptions[2].onNext([second[50], ...pageItems('p2', 9, -80)]));
    expect(ids()).toHaveLength(109);
    expect(current.hasMore).toBe(false);

    act(() => current.loadMore());
    expect(subscriptions).toHaveLength(3);
    act(() => renderer.unmount());
    subscriptions.forEach(subscription => expect(subscription.unsubscribe).toHaveBeenCalled());
  });

  it('fills the hole left when newer entries push the tail of a page past the next anchor', () => {
    const renderer = render('ws-1');
    const first = pageItems('p0', 50, 20);
    act(() => subscriptions[0].onNext(first));
    act(() => current.loadMore());
    act(() => subscriptions[1].onNext([first[49], ...pageItems('p1', 50, -30)]));
    expect(gaps).toHaveLength(0);

    const shifted = [...pageItems('new', 2, 22), ...first.slice(0, 48)];
    act(() => subscriptions[0].onNext(shifted));
    expect(gaps).toHaveLength(1);
    expect(gaps[0].from.entry.id).toBe('p0-47');
    expect(gaps[0].to.entry.id).toBe('p0-49');
    act(() => gaps[0].onNext([first[47], first[48], first[49]]));
    expect(ids()).toContain('p0-48');
    expect(ids()).toHaveLength(102);
    expect(ids().slice(0, 4)).toEqual(['new-0', 'new-1', 'p0-0', 'p0-1']);

    act(() => subscriptions[0].onNext(first));
    expect(gaps[0].unsubscribe).toHaveBeenCalled();
    expect(ids()).toContain('p0-49');
    expect(ids()).toHaveLength(100);
    act(() => renderer.unmount());
  });

  it('reports a failed first page and starts over on retry', () => {
    const renderer = render('ws-1');
    act(() => subscriptions[0].onError({ code: 'firestore/permission-denied' }));
    expect(current.status).toBe('error');
    expect(current.error).toBe('You do not have permission to do that.');

    act(() => current.retry());
    expect(subscriptions[0].unsubscribe).toHaveBeenCalled();
    expect(subscriptions).toHaveLength(2);
    expect(current.status).toBe('loading');
    act(() => subscriptions[1].onNext(pageItems('p0', 3, 20)));
    expect(current.status).toBe('ready');
    expect(current.error).toBeNull();
    expect(ids()).toHaveLength(3);
    act(() => renderer.unmount());
  });

  it('offers a retry when an older page fails', () => {
    const renderer = render('ws-1');
    act(() => subscriptions[0].onNext(pageItems('p0', 50, 20)));
    act(() => current.loadMore());
    act(() => subscriptions[1].onError({ code: 'firestore/unavailable' }));
    expect(current.status).toBe('ready');
    expect(current.loadMoreError).toBe('Network error. Check your connection and try again.');
    expect(current.hasMore).toBe(false);
    expect(current.loadingMore).toBe(false);

    act(() => current.retryPage());
    expect(subscriptions).toHaveLength(3);
    expect(current.loadMoreError).toBeNull();
    act(() => subscriptions[2].onNext(pageItems('p1', 51, -30)));
    expect(current.hasMore).toBe(true);
    expect(current.loadMoreError).toBeNull();
    act(() => renderer.unmount());
  });

  it('starts over when the workspace changes', () => {
    const renderer = render('ws-1');
    act(() => subscriptions[0].onNext(pageItems('p0', 50, 20)));
    act(() => current.loadMore());
    expect(subscriptions).toHaveLength(2);

    act(() => renderer.update(<Probe workspaceId="ws-2" />));
    subscriptions.slice(0, 2).forEach(subscription => expect(subscription.unsubscribe).toHaveBeenCalled());
    expect(subscriptions).toHaveLength(3);
    expect(subscriptions[2].workspaceId).toBe('ws-2');
    expect(subscriptions[2].page).toBe(0);
    expect(current.status).toBe('loading');
    expect(current.entries).toEqual([]);
    act(() => subscriptions[2].onNext(pageItems('q0', 2, 1)));
    expect(ids()).toEqual(['q0-0', 'q0-1']);
    expect(current.hasMore).toBe(false);
    act(() => renderer.unmount());
  });

  it('queries within the date range and starts over when the range changes', () => {
    const range: DateRange = { from: new Date(2026, 10, 1), to: null };
    const renderer = render('ws-1', range);
    expect(subscriptions[0].range).toBe(range);
    act(() => subscriptions[0].onNext(pageItems('p0', 2, 5)));
    expect(ids()).toEqual(['p0-0', 'p0-1']);

    const next: DateRange = { from: new Date(2026, 10, 1), to: new Date(2026, 10, 20) };
    act(() => renderer.update(<Probe workspaceId="ws-1" range={next} />));
    expect(subscriptions[0].unsubscribe).toHaveBeenCalled();
    expect(subscriptions).toHaveLength(2);
    expect(subscriptions[1].page).toBe(0);
    expect(subscriptions[1].range).toBe(next);
    expect(current.status).toBe('loading');
    expect(current.entries).toEqual([]);
    act(() => subscriptions[1].onNext(pageItems('p1', 2, 5)));
    expect(ids()).toEqual(['p1-0', 'p1-1']);
    act(() => renderer.unmount());
  });

  it('keeps the subscription when an equal range arrives as a new object', () => {
    const renderer = render('ws-1', { from: new Date(2026, 10, 1), to: null });
    act(() =>
      renderer.update(
        <Probe workspaceId="ws-1" range={{ from: new Date(2026, 10, 1), to: null }} />,
      ),
    );
    expect(subscriptions).toHaveLength(1);
    expect(subscriptions[0].unsubscribe).not.toHaveBeenCalled();
    act(() => renderer.unmount());
  });
});
