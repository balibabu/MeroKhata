import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, View, type ListRenderItemInfo } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, EmptyState, Spinner, TAB_BAR_SPACE } from '@/components';
import { formatMoney } from '@/lib/money';
import type { Entry } from '@/models/entry';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { useEntryPages } from '@/state/useEntryPages';
import { useSheets } from '@/features/shell/SheetsContext';
import { SyncBanner } from '@/features/shell/SyncBanner';
import {
  defaultEntryFilter,
  filterEntries,
  isFilterActive,
  sumSigned,
  type EntryFilter,
} from '@/utils/filterEntries';
import { groupEntriesByDay } from '@/utils/groupEntries';
import type { DateRange } from '@/utils/dateRange';
import { EntryRow } from './EntryRow';
import { EntriesFilters } from './EntriesFilters';

type ListItem =
  | { kind: 'header'; key: string; label: string }
  | { kind: 'row'; key: string; entry: Entry; first: boolean };

const SEARCH_MIN_RESULTS = 30;
const LOAD_AHEAD_SCREENS = 1;

function toItems(entries: Entry[]): ListItem[] {
  const items: ListItem[] = [];
  for (const group of groupEntriesByDay(entries)) {
    items.push({ kind: 'header', key: `h:${group.key}`, label: group.label });
    group.entries.forEach((entry, index) =>
      items.push({ kind: 'row', key: entry.id, entry, first: index === 0 }),
    );
  }
  return items;
}

export function EntriesScreen() {
  const insets = useSafeAreaInsets();
  const { active, resolving } = useWorkspaces();
  const { openCreateEntry, openEntryActions, openDateFilter } = useSheets();
  const [filter, setFilter] = useState<EntryFilter>(defaultEntryFilter);
  const [range, setRange] = useState<DateRange | null>(null);
  const { entries, status, error, hasMore, loadingMore, loadMoreError, loadMore, retry, retryPage } =
    useEntryPages(active?.id ?? null, range);

  const filteredEntries = useMemo(() => filterEntries(entries, filter), [entries, filter]);
  const items = useMemo(() => toItems(filteredEntries), [filteredEntries]);
  const total = useMemo(() => sumSigned(filteredEntries), [filteredEntries]);
  const searching = isFilterActive(filter) && hasMore;
  const narrowed = isFilterActive(filter) || range !== null;

  useEffect(() => {
    if (searching && !loadingMore && !loadMoreError && filteredEntries.length < SEARCH_MIN_RESULTS) {
      loadMore();
    }
  }, [searching, loadingMore, loadMoreError, filteredEntries.length, loadMore]);

  const currency = active?.currency ?? 'NPR';
  const renderRow = useCallback(
    ({ item }: ListRenderItemInfo<ListItem>) => {
      if (item.kind === 'header') {
        return (
          <AppText variant="label" color="muted" style={{ marginTop: 14, marginBottom: 2 }}>
            {item.label}
          </AppText>
        );
      }
      return (
        <EntryRow entry={item.entry} currency={currency} first={item.first} onPress={openEntryActions} />
      );
    },
    [currency, openEntryActions],
  );

  let emptyState;
  if (!active) {
    emptyState = resolving ? (
      <Spinner label="Loading workspace" />
    ) : (
      <EmptyState icon="alert" title="No workspace yet" hint="Create one from the Workspace tab." />
    );
  } else if (status === 'loading') {
    emptyState = <Spinner label="Loading entries" />;
  } else if (status === 'error') {
    emptyState = (
      <EmptyState
        icon="alert"
        title="Could not load entries"
        hint={error ?? undefined}
        action={{ label: 'Try again', onPress: retry }}
      />
    );
  } else if (entries.length === 0 && !narrowed) {
    emptyState = (
      <EmptyState
        icon="entries"
        title="No entries yet"
        hint="Add your first income or expense."
        action={{ label: 'Add entry', onPress: openCreateEntry }}
      />
    );
  } else if (searching) {
    emptyState = <Spinner size="small" label="Searching older entries…" />;
  } else {
    emptyState = (
      <EmptyState
        icon="search"
        title="No entries match"
        hint="Clear the search, category or date filter."
      />
    );
  }

  const footer = loadMoreError ? (
    <View style={{ alignItems: 'center', gap: 6, paddingVertical: 12 }}>
      <AppText variant="label" color="muted">
        Older entries did not load.
      </AppText>
      <Button label="Try again" variant="text" size="small" onPress={retryPage} />
    </View>
  ) : loadingMore && items.length > 0 ? (
    <Spinner
      size="small"
      label={searching ? 'Searching older entries…' : 'Loading older entries…'}
      style={{ paddingVertical: 16 }}
    />
  ) : null;

  const countLabel = `${filteredEntries.length}${hasMore ? '+' : ''} ${
    filteredEntries.length === 1 ? 'entry' : 'entries'
  }`;

  return (
    <FlatList
      data={items}
      keyExtractor={item => item.key}
      renderItem={renderRow}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      onEndReached={loadMore}
      onEndReachedThreshold={LOAD_AHEAD_SCREENS}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: insets.top + 10,
        paddingBottom: TAB_BAR_SPACE + insets.bottom + 16,
      }}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <SyncBanner />
          <AppText variant="h2">Entries</AppText>
          <EntriesFilters
            filter={filter}
            onFilterChange={setFilter}
            range={range}
            onClearRange={() => setRange(null)}
            onOpenDateFilter={() => openDateFilter(range, setRange)}
          />
          {status === 'ready' && active ? (
            <AppText variant="label" color="muted">
              {countLabel}, total {formatMoney(total, active.currency)}
            </AppText>
          ) : null}
        </View>
      }
      ListEmptyComponent={emptyState}
      ListFooterComponent={footer ?? undefined}
    />
  );
}
