import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Unsubscribe } from '@react-native-firebase/firestore';
import { describeError, getErrorCode } from '@/lib/errors';
import type { Entry } from '@/models/entry';
import {
  comparePageItems,
  observeEntryGap,
  observeEntryPage,
  pageLimit,
  type EntryPageItem,
} from '@/services/firestore/entryPages';
import { compareEntries } from '@/utils/groupEntries';
import { dateRangeKey, type DateRange } from '@/utils/dateRange';
import type { LoadStatus } from './WorkspacesProvider';

export type PagesStatus = LoadStatus | 'idle';

interface Page {
  anchor: EntryPageItem | null;
  items: EntryPageItem[];
  error: string | null;
  loaded: boolean;
}

interface GapTarget {
  key: string;
  from: EntryPageItem;
  to: EntryPageItem;
}

export interface EntryPages {
  entries: Entry[];
  status: PagesStatus;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  loadMoreError: string | null;
  loadMore: () => void;
  retry: () => void;
  retryPage: () => void;
}

function bump(value: number): number {
  return value + 1;
}

function lastItem(page: Page): EntryPageItem | null {
  return page.items[page.items.length - 1] ?? null;
}

function mergeItems(groups: EntryPageItem[][]): EntryPageItem[] {
  const seen = new Set<string>();
  const merged: EntryPageItem[] = [];
  for (const item of groups.flat()) {
    if (!seen.has(item.entry.id)) {
      seen.add(item.entry.id);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => compareEntries(a.entry, b.entry));
}

function withPage(pages: Page[], index: number, patch: Partial<Page>): Page[] {
  return pages[index] ? pages.map((page, i) => (i === index ? { ...page, ...patch } : page)) : pages;
}

export function useEntryPages(workspaceId: string | null, range: DateRange | null = null): EntryPages {
  const [pages, setPages] = useState<Page[]>([]);
  const [gapItems, setGapItems] = useState<Record<string, EntryPageItem[]>>({});
  const [resetToken, reset] = useReducer(bump, 0);
  const pagesRef = useRef<Page[]>([]);
  const subscriptions = useRef(new Map<string, Unsubscribe>());
  const gapAnchors = useRef(new Map<string, string>());
  const rangeRef = useRef(range);
  pagesRef.current = pages;
  rangeRef.current = range;
  const rangeKey = dateRangeKey(range);

  const detach = useCallback((key: string) => {
    subscriptions.current.get(key)?.();
    subscriptions.current.delete(key);
  }, []);

  const detachAll = useCallback(() => {
    subscriptions.current.forEach(unsubscribe => unsubscribe());
    subscriptions.current.clear();
    gapAnchors.current.clear();
  }, []);

  const attachPage = useCallback(
    (index: number) => {
      if (!workspaceId) {
        return;
      }
      const anchor = index === 0 ? null : lastItem(pagesRef.current[index - 1]);
      if (index > 0 && !anchor) {
        return;
      }
      Array.from(subscriptions.current.keys())
        .filter(key => key.startsWith('page:') && Number(key.slice(5)) >= index)
        .forEach(detach);
      setPages(current => {
        const next = current.slice(0, index);
        next[index] = { anchor, items: [], error: null, loaded: false };
        return next;
      });
      const unsubscribe = observeEntryPage(
        workspaceId,
        index,
        anchor,
        items => setPages(current => withPage(current, index, { items, error: null, loaded: true })),
        error => setPages(current => withPage(current, index, { error: describeError(error), loaded: true })),
        rangeRef.current,
      );
      subscriptions.current.set(`page:${index}`, unsubscribe);
    },
    [workspaceId, detach],
  );

  useEffect(() => {
    detachAll();
    setPages([]);
    setGapItems({});
    if (workspaceId) {
      attachPage(0);
    }
    return detachAll;
  }, [workspaceId, rangeKey, resetToken, attachPage, detachAll]);

  const gapTargets = useMemo(() => {
    const targets: GapTarget[] = [];
    for (let index = 1; index < pages.length; index++) {
      const { anchor } = pages[index];
      const previous = pages[index - 1];
      const previousLast = lastItem(previous);
      if (!anchor || !previousLast || !previous.loaded) {
        continue;
      }
      const present = previous.items.some(item => item.entry.id === anchor.entry.id);
      if (!present && comparePageItems(anchor, previousLast) > 0) {
        targets.push({ key: `gap:${index}`, from: previousLast, to: anchor });
      }
    }
    return targets;
  }, [pages]);

  useEffect(() => {
    const wanted = new Map(gapTargets.map(target => [target.key, target]));
    Array.from(subscriptions.current.keys())
      .filter(key => key.startsWith('gap:') && !wanted.has(key))
      .forEach(key => {
        detach(key);
        gapAnchors.current.delete(key);
        setGapItems(current => {
          if (!(key in current)) {
            return current;
          }
          const next = { ...current };
          delete next[key];
          return next;
        });
      });
    if (!workspaceId) {
      return;
    }
    wanted.forEach(target => {
      if (gapAnchors.current.get(target.key) === target.from.entry.id) {
        return;
      }
      detach(target.key);
      gapAnchors.current.set(target.key, target.from.entry.id);
      setGapItems(current => ({ ...current, [target.key]: [] }));
      const unsubscribe = observeEntryGap(
        workspaceId,
        target.from,
        target.to,
        items => setGapItems(current => ({ ...current, [target.key]: items })),
        error => console.warn(`[firestore] entry gap listener failed: ${getErrorCode(error) ?? 'unknown'}`),
      );
      subscriptions.current.set(target.key, unsubscribe);
    });
  }, [gapTargets, workspaceId, detach]);

  const items = useMemo(
    () => mergeItems([...pages.map(page => page.items), ...Object.values(gapItems)]),
    [pages, gapItems],
  );
  const entries = useMemo(() => items.map(item => item.entry), [items]);

  const first = pages[0];
  const last = pages[pages.length - 1];
  const status: PagesStatus = !workspaceId
    ? 'idle'
    : !first || !first.loaded
      ? 'loading'
      : first.error
        ? 'error'
        : 'ready';
  const hasMore = !!last && last.loaded && !last.error && last.items.length >= pageLimit(pages.length - 1);
  const loadingMore = pages.length > 1 && !!last && !last.loaded && !last.error;

  const loadMore = useCallback(() => {
    const current = pagesRef.current;
    const tail = current[current.length - 1];
    if (!workspaceId || !tail || !tail.loaded || tail.error || tail.items.length < pageLimit(current.length - 1)) {
      return;
    }
    attachPage(current.length);
  }, [workspaceId, attachPage]);

  const retryPage = useCallback(() => {
    attachPage(Math.max(0, pagesRef.current.length - 1));
  }, [attachPage]);

  return {
    entries,
    status,
    error: first?.error ?? null,
    hasMore,
    loadingMore,
    loadMoreError: pages.length > 1 ? (last?.error ?? null) : null,
    loadMore,
    retry: reset,
    retryPage,
  };
}
