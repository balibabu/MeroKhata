import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import type { Entry } from '@/models/entry';
import type { PeriodKey } from '@/models/period';
import type { Workspace } from '@/models/workspace';
import { usePeriodSummary, type PeriodSummary } from '@/features/dashboard/usePeriodSummary';
import { expectedTotalsKeys } from '@/utils/period';

const mockObserveTotals = jest.fn();
const mockEnsureTotals = jest.fn();
const mockObserveEntries = jest.fn();
const mockNetInfo = { isConnected: true as boolean | null, isInternetReachable: true as boolean | null };

jest.mock('@react-native-community/netinfo', () => ({
  useNetInfo: () => mockNetInfo,
}));

jest.mock('@/services/firestore/totals', () => ({
  ...jest.requireActual('@/services/firestore/totals'),
  observeTotals: (...args: unknown[]) => mockObserveTotals(...args),
  ensureTotals: (...args: unknown[]) => mockEnsureTotals(...args),
}));

jest.mock('@/services/firestore/entries', () => ({
  ...jest.requireActual('@/services/firestore/entries'),
  observeEntriesInRange: (...args: unknown[]) => mockObserveEntries(...args),
}));

type TotalsListener = (totals: Record<string, unknown>) => void;

interface TotalsSubscription {
  level: string;
  from: string;
  to: string;
  onNext: TotalsListener;
  unsubscribe: jest.Mock;
}

const workspace: Workspace = {
  id: 'ws-1',
  name: 'home',
  emoji: '🏡',
  currency: 'NPR',
  ownerId: 'uid-1',
  members: [{ uid: 'uid-1', displayName: 'Tester', role: 'owner', joinedAt: new Date(0) }],
  invitedEmails: [],
  stats: { income: 0, expense: 0, balance: 0, entries: 0 },
  createdAt: new Date(2024, 0, 5),
};

const subscriptions: TotalsSubscription[] = [];
let current!: PeriodSummary;

function Probe({ period }: { period: PeriodKey }) {
  current = usePeriodSummary(workspace, period);
  return null;
}

const act = (fn: () => void) => ReactTestRenderer.act(fn);

function render(period: PeriodKey = 'month') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(<Probe period={period} />);
  });
  return renderer;
}

function built(key: string, totals: Record<string, unknown> = {}) {
  return [key, { income: 0, expense: 0, categories: {}, entries: 0, built: true, ...totals }];
}

function snapshot(keys: string[], unbuilt: string[] = []) {
  return Object.fromEntries(
    keys.map(key => [key, { income: 0, expense: 0, categories: {}, entries: 0, built: !unbuilt.includes(key) }]),
  );
}

function entry(note: string, amount: number): Entry {
  const date = new Date();
  date.setDate(1);
  return {
    id: note,
    workspaceId: 'ws-1',
    type: 'expense',
    amount,
    category: 'Food',
    note,
    date,
    createdBy: 'uid-1',
    createdAt: date,
    updatedAt: date,
  };
}

beforeEach(() => {
  subscriptions.length = 0;
  mockObserveTotals
    .mockReset()
    .mockImplementation((_ws, level, from, to, onNext) => {
      const subscription: TotalsSubscription = { level, from, to, onNext, unsubscribe: jest.fn() };
      subscriptions.push(subscription);
      return subscription.unsubscribe;
    });
  mockEnsureTotals.mockReset().mockResolvedValue(true);
  mockObserveEntries.mockReset().mockImplementation((_ws, _from, onNext) => {
    onNext([entry('Momo', 120)]);
    return () => {};
  });
  mockNetInfo.isConnected = true;
  mockNetInfo.isInternetReachable = true;
});

describe('usePeriodSummary', () => {
  it('summarises built totals without reading any entries', () => {
    const renderer = render();
    const keys = expectedTotalsKeys('month', new Date(), workspace.createdAt);
    expect(subscriptions).toHaveLength(1);
    expect(subscriptions[0].level).toBe('days');
    expect([subscriptions[0].from, subscriptions[0].to]).toEqual([keys.days[0], keys.days[keys.days.length - 1]]);
    expect(current.status).toBe('loading');

    act(() => subscriptions[0].onNext(Object.fromEntries([built(keys.days[0], { income: 300, expense: 40, entries: 2, categories: { Food: 40 } }), ...keys.days.slice(1).map(key => built(key))])));
    expect(current.status).toBe('ready');
    expect(current.summary.count).toBe(2);
    expect(current.summary.income).toBe(300);
    expect(current.summary.expense).toBe(40);
    expect(current.summary.categories).toEqual([
      expect.objectContaining({ category: expect.objectContaining({ key: 'Food' }), total: 40, share: 1 }),
    ]);
    expect(mockEnsureTotals).not.toHaveBeenCalled();
    expect(mockObserveEntries).not.toHaveBeenCalled();
    act(() => renderer.unmount());
    expect(subscriptions[0].unsubscribe).toHaveBeenCalled();
  });

  it('rebuilds unbuilt documents online and only falls back to entries after a grace period', () => {
    jest.useFakeTimers();
    try {
      const renderer = render();
      const keys = expectedTotalsKeys('month', new Date(), workspace.createdAt);
      const unbuilt = keys.days.slice(0, Math.min(2, keys.days.length));
      act(() => subscriptions[0].onNext(snapshot(keys.days, unbuilt)));
      expect(mockEnsureTotals).toHaveBeenCalledTimes(unbuilt.length);
      unbuilt.forEach(key => expect(mockEnsureTotals).toHaveBeenCalledWith('ws-1', 'days', key));
      expect(current.status).toBe('ready');
      expect(mockObserveEntries).not.toHaveBeenCalled();

      act(() => jest.advanceTimersByTime(1499));
      expect(mockObserveEntries).not.toHaveBeenCalled();
      act(() => jest.advanceTimersByTime(1));
      expect(mockObserveEntries).toHaveBeenCalledTimes(1);
      expect(mockObserveEntries.mock.calls[0][1]).toEqual(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
      expect(current.summary.count).toBe(1);
      expect(current.summary.expense).toBe(120);

      act(() => subscriptions[0].onNext(snapshot(keys.days)));
      expect(current.summary.count).toBe(0);
      expect(mockEnsureTotals).toHaveBeenCalledTimes(unbuilt.length);
      act(() => renderer.unmount());
    } finally {
      jest.useRealTimers();
    }
  });

  it('reads the entries from the cache right away when offline and never tries a transaction', () => {
    mockNetInfo.isConnected = false;
    const renderer = render();
    const keys = expectedTotalsKeys('month', new Date(), workspace.createdAt);
    act(() => subscriptions[0].onNext(snapshot(keys.days, keys.days)));
    expect(mockEnsureTotals).not.toHaveBeenCalled();
    expect(mockObserveEntries).toHaveBeenCalledTimes(1);
    expect(current.summary.expense).toBe(120);
    act(() => renderer.unmount());
  });

  it('reads whole months for the year and days for the current one', () => {
    const renderer = render('year');
    const keys = expectedTotalsKeys('year', new Date(), workspace.createdAt);
    expect(subscriptions.map(subscription => subscription.level)).toEqual(['days', 'months']);
    expect([subscriptions[1].from, subscriptions[1].to]).toEqual([keys.months[0], keys.months[keys.months.length - 1]]);
    act(() => subscriptions[0].onNext(snapshot(keys.days)));
    const unbuilt = keys.months.slice(0, Math.min(2, keys.months.length));
    act(() => subscriptions[1].onNext(snapshot(keys.months, unbuilt)));
    expect(mockEnsureTotals).toHaveBeenCalledTimes(unbuilt.length);
    expect(mockEnsureTotals).toHaveBeenCalledWith('ws-1', 'months', keys.months[0]);
    expect(current.summary.buckets).toHaveLength(12);
    act(() => renderer.unmount());
  });

  it('re-subscribes when asked to retry', () => {
    const renderer = render();
    expect(subscriptions).toHaveLength(1);
    act(() => current.retry());
    expect(subscriptions).toHaveLength(2);
    expect(subscriptions[0].unsubscribe).toHaveBeenCalledTimes(1);
    expect(current.status).toBe('loading');
    act(() => renderer.unmount());
  });
});
