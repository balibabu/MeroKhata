import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { fromDayKey } from '@/lib/dates';
import { describeError, getErrorCode } from '@/lib/errors';
import { useRetryingSubscription } from '@/lib/useRetryingSubscription';
import { useToday } from '@/lib/useToday';
import type { Entry } from '@/models/entry';
import type { PeriodKey } from '@/models/period';
import type { TotalsMap } from '@/models/totals';
import type { Workspace } from '@/models/workspace';
import { observeEntriesInRange } from '@/services/firestore/entries';
import { ensureTotals, observeTotals, type TotalsSnapshot } from '@/services/firestore/totals';
import { useConnectivity } from '@/state/SyncStatus';
import type { LoadStatus } from '@/state/WorkspacesProvider';
import { summarize, summarizeTotals, type Summary } from '@/utils/aggregate';
import { expectedTotalsKeys, getPeriodRange } from '@/utils/period';

const FALLBACK_GRACE_MS = 1500;
const BUILD_CONCURRENCY = 4;

type SnapshotMap = Record<string, TotalsSnapshot>;

export interface PeriodSummary {
  summary: Summary;
  status: LoadStatus;
  error: string | null;
  retry: () => void;
}

function bump(value: number): number {
  return value + 1;
}

function toTotalsMap(snapshots: SnapshotMap): TotalsMap {
  return Object.fromEntries(
    Object.entries(snapshots).map(([key, { income, expense, categories, entries }]) => [
      key,
      { income, expense, categories, entries },
    ]),
  );
}

async function inBatches<T>(items: T[], size: number, task: (item: T) => Promise<unknown>): Promise<void> {
  for (let start = 0; start < items.length; start += size) {
    await Promise.all(items.slice(start, start + size).map(task));
  }
}

export function usePeriodSummary(workspace: Workspace | null, period: PeriodKey): PeriodSummary {
  const workspaceId = workspace?.id ?? null;
  const since = workspace?.createdAt ?? null;
  const todayKey = useToday();
  const connectivity = useConnectivity();
  const [retryToken, retry] = useReducer(bump, 0);
  const [daily, setDaily] = useState<SnapshotMap>({});
  const [monthly, setMonthly] = useState<SnapshotMap>({});
  const [loaded, setLoaded] = useState<{ days: boolean; months: boolean }>({ days: false, months: false });
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [fallback, setFallback] = useState<Entry[] | null>(null);
  const [fallbackWanted, setFallbackWanted] = useState(false);

  const keys = useMemo(
    () => expectedTotalsKeys(period, fromDayKey(todayKey) ?? new Date(), since),
    [period, todayKey, since],
  );
  const days = keys.days;
  const months = keys.months;
  const dailyFrom = days[0];
  const dailyTo = days[days.length - 1];
  const monthlyFrom = months[0];
  const monthlyTo = months[months.length - 1];

  const subscribeDaily = useCallback(
    (onNext: (value: SnapshotMap) => void, onError: (err: unknown) => void) => {
      if (!workspaceId || !dailyFrom || !dailyTo) {
        throw new Error('Daily totals subscribed without a workspace.');
      }
      return observeTotals(workspaceId, 'days', dailyFrom, dailyTo, onNext, onError);
    },
    [workspaceId, dailyFrom, dailyTo],
  );
  const subscribeMonthly = useCallback(
    (onNext: (value: SnapshotMap) => void, onError: (err: unknown) => void) => {
      if (!workspaceId || !monthlyFrom || !monthlyTo) {
        throw new Error('Monthly totals subscribed without a workspace.');
      }
      return observeTotals(workspaceId, 'months', monthlyFrom, monthlyTo, onNext, onError);
    },
    [workspaceId, monthlyFrom, monthlyTo],
  );
  const handleDailyNext = useCallback((value: SnapshotMap) => {
    setDaily(value);
    setLoaded(current => ({ ...current, days: true }));
    setStatus('ready');
    setError(null);
  }, []);
  const handleMonthlyNext = useCallback((value: SnapshotMap) => {
    setMonthly(value);
    setLoaded(current => ({ ...current, months: true }));
    setStatus('ready');
    setError(null);
  }, []);
  const handleError = useCallback((err: unknown) => {
    setError(describeError(err));
    setStatus('error');
  }, []);
  const handleRetry = useCallback(() => setStatus('loading'), []);

  useRetryingSubscription<SnapshotMap>({
    enabled: !!workspaceId && !!dailyFrom,
    retryToken,
    subscribe: subscribeDaily,
    onNext: handleDailyNext,
    onError: handleError,
    onRetry: handleRetry,
  });
  useRetryingSubscription<SnapshotMap>({
    enabled: !!workspaceId && !!monthlyFrom,
    retryToken,
    subscribe: subscribeMonthly,
    onNext: handleMonthlyNext,
    onError: handleError,
    onRetry: handleRetry,
  });

  const missingDays = useMemo(
    () => (loaded.days ? days.filter(key => !daily[key]?.built) : []),
    [loaded.days, days, daily],
  );
  const missingMonths = useMemo(
    () => (loaded.months ? months.filter(key => !monthly[key]?.built) : []),
    [loaded.months, months, monthly],
  );
  const built =
    loaded.days && missingDays.length === 0 && (months.length === 0 || (loaded.months && missingMonths.length === 0));

  useEffect(() => {
    if (!workspaceId || connectivity === 'offline' || (missingDays.length === 0 && missingMonths.length === 0)) {
      return;
    }
    inBatches(missingDays, BUILD_CONCURRENCY, key => ensureTotals(workspaceId, 'days', key));
    inBatches(missingMonths, BUILD_CONCURRENCY, key => ensureTotals(workspaceId, 'months', key));
  }, [workspaceId, connectivity, missingDays, missingMonths, retryToken]);

  useEffect(() => {
    if (built || !workspaceId) {
      setFallbackWanted(false);
      return;
    }
    if (connectivity === 'offline') {
      setFallbackWanted(true);
      return;
    }
    const timer = setTimeout(() => setFallbackWanted(true), FALLBACK_GRACE_MS);
    return () => clearTimeout(timer);
  }, [built, connectivity, workspaceId, missingDays, missingMonths]);

  useEffect(() => {
    setFallback(null);
  }, [period]);

  const fallbackFrom = useMemo(
    () => (period === 'all' ? undefined : getPeriodRange(period, fromDayKey(todayKey) ?? new Date()).start),
    [period, todayKey],
  );
  const subscribeFallback = useCallback(
    (onNext: (value: Entry[]) => void, onError: (err: unknown) => void) => {
      if (!workspaceId) {
        throw new Error('Entries subscribed without a workspace.');
      }
      return observeEntriesInRange(workspaceId, fallbackFrom, onNext, onError);
    },
    [workspaceId, fallbackFrom],
  );
  const handleFallbackNext = useCallback((value: Entry[]) => setFallback(value), []);
  const handleFallbackError = useCallback((err: unknown) => {
    console.warn(`[firestore] summary fallback failed: ${getErrorCode(err) ?? 'unknown'}`);
  }, []);

  useRetryingSubscription<Entry[]>({
    enabled: !!workspaceId && !built && fallbackWanted,
    retryToken,
    subscribe: subscribeFallback,
    onNext: handleFallbackNext,
    onError: handleFallbackError,
  });

  const summary = useMemo(() => {
    const now = fromDayKey(todayKey) ?? new Date();
    if (!built && fallback) {
      return summarize(fallback, period, now);
    }
    return summarizeTotals({ daily: toTotalsMap(daily), monthly: toTotalsMap(monthly) }, period, now);
  }, [built, fallback, daily, monthly, period, todayKey]);

  return { summary, status, error, retry };
}
