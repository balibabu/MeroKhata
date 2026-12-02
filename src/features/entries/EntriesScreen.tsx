import { useState } from 'react';
import { FlatList, ScrollView, View, type ListRenderItemInfo } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Chip, EmptyState, Input, Segment, Spinner, TAB_BAR_SPACE } from '@/components';
import { categories } from '@/data/categories';
import { formatMoney } from '@/lib/money';
import type { Entry } from '@/models/entry';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { useSheets } from '@/features/shell/SheetsContext';
import { SyncBanner } from '@/features/shell/SyncBanner';
import {
  defaultEntryFilter,
  filterEntries,
  sumSigned,
  type EntryFilter,
  type TypeFilter,
} from '@/utils/filterEntries';
import { groupEntriesByDay } from '@/utils/groupEntries';
import { EntryRow } from './EntryRow';

type ListItem =
  | { kind: 'header'; key: string; label: string }
  | { kind: 'row'; key: string; entry: Entry; first: boolean };

const typeOptions: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
];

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
  const { active, entries, entriesStatus, entriesError, retryEntries } = useWorkspaces();
  const { openCreateEntry, openEntryActions } = useSheets();
  const [filter, setFilter] = useState<EntryFilter>(defaultEntryFilter);

  const filteredEntries = filterEntries(entries, filter);
  const items = toItems(filteredEntries);
  const total = sumSigned(filteredEntries);
  const chipCategories =
    filter.type === 'all'
      ? categories
      : categories.filter(category => category.type === filter.type);

  const setType = (type: TypeFilter) => {
    setFilter(current => {
      if (type === 'all' || current.category === 'all') {
        return { ...current, type };
      }
      const stillValid = categories.some(
        category => category.key === current.category && category.type === type,
      );
      return { ...current, type, category: stillValid ? current.category : 'all' };
    });
  };

  const renderRow = ({ item }: ListRenderItemInfo<ListItem>) => {
    if (item.kind === 'header') {
      return (
        <AppText variant="label" color="muted" style={{ marginTop: 14, marginBottom: 2 }}>
          {item.label}
        </AppText>
      );
    }
    return (
      <EntryRow
        entry={item.entry}
        currency={active?.currency ?? 'NPR'}
        first={item.first}
        onPress={openEntryActions}
      />
    );
  };

  let emptyState;
  if (entriesStatus === 'loading') {
    emptyState = <Spinner label="Loading entries" />;
  } else if (entriesStatus === 'error') {
    emptyState = (
      <EmptyState
        icon="alert"
        title="Could not load entries"
        hint={entriesError ?? undefined}
        action={{ label: 'Try again', onPress: retryEntries }}
      />
    );
  } else if (!active) {
    emptyState = <EmptyState icon="alert" title="No workspace selected" />;
  } else if (entries.length === 0) {
    emptyState = (
      <EmptyState
        icon="entries"
        title="No entries yet"
        hint="Add your first income or expense."
        action={{ label: 'Add entry', onPress: openCreateEntry }}
      />
    );
  } else {
    emptyState = (
      <EmptyState icon="search" title="No entries match" hint="Clear the search or pick another category." />
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={item => item.key}
      renderItem={renderRow}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: insets.top + 10,
        paddingBottom: TAB_BAR_SPACE + insets.bottom + 16,
      }}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <SyncBanner />
          <AppText variant="h2">Entries</AppText>
          <Input
            leftIcon="search"
            placeholder="Search by note or category"
            value={filter.query}
            onChangeText={query => setFilter(current => ({ ...current, query }))}
            autoCapitalize="none"
            returnKeyType="search"
          />
          <Segment<TypeFilter> options={typeOptions} value={filter.type} onChange={setType} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
          >
            <Chip
              label={filter.type === 'all' ? 'All categories' : 'All'}
              selected={filter.category === 'all'}
              onPress={() => setFilter(current => ({ ...current, category: 'all' }))}
            />
            {chipCategories.map(category => (
              <Chip
                key={`${category.type}:${category.key}`}
                label={category.label}
                emoji={category.emoji}
                selected={filter.category === category.key}
                onPress={() =>
                  setFilter(current => ({
                    ...current,
                    category: category.key,
                    type: current.type === 'all' ? category.type : current.type,
                  }))
                }
              />
            ))}
          </ScrollView>
          {entriesStatus === 'ready' && active ? (
            <AppText variant="label" color="muted">
              {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}, total{' '}
              {formatMoney(total, active.currency)}
            </AppText>
          ) : null}
        </View>
      }
      ListEmptyComponent={emptyState}
    />
  );
}
