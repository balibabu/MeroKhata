import { Pressable, ScrollView, View } from 'react-native';
import { AppText, Button, Chip, Icon, Input, Segment } from '@/components';
import { categories, type Category } from '@/data/categories';
import { describeDateRange, type DateRange } from '@/utils/dateRange';
import type { EntryFilter, TypeFilter } from '@/utils/filterEntries';

const typeOptions: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
];

interface EntriesFiltersProps {
  filter: EntryFilter;
  onFilterChange: (update: (current: EntryFilter) => EntryFilter) => void;
  range: DateRange | null;
  onClearRange: () => void;
  onOpenDateFilter: () => void;
}

export function EntriesFilters({
  filter,
  onFilterChange,
  range,
  onClearRange,
  onOpenDateFilter,
}: EntriesFiltersProps) {
  const chipCategories =
    filter.type === 'all'
      ? categories
      : categories.filter(category => category.type === filter.type);

  const setType = (type: TypeFilter) =>
    onFilterChange(current => {
      if (type === 'all' || current.category === 'all') {
        return { ...current, type };
      }
      const stillValid = categories.some(
        category => category.key === current.category && category.type === type,
      );
      return { ...current, type, category: stillValid ? current.category : 'all' };
    });

  const pickCategory = (category: Category) =>
    onFilterChange(current => ({
      ...current,
      category: category.key,
      type: current.type === 'all' ? category.type : current.type,
    }));

  return (
    <>
      <Input
        leftIcon="search"
        placeholder="Search by note or category"
        value={filter.query}
        onChangeText={query => onFilterChange(current => ({ ...current, query }))}
        autoCapitalize="none"
        returnKeyType="search"
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filter by date"
            accessibilityState={{ selected: !!range }}
            hitSlop={6}
            onPress={onOpenDateFilter}
            style={({ pressed }) => ({ padding: 6, marginRight: -6, opacity: pressed ? 0.7 : 1 })}
          >
            <Icon name="gear" size={20} color={range ? 'accent' : 'muted'} />
          </Pressable>
        }
      />
      {range ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="calendar" size={16} color="accent" />
          <AppText variant="label" color="accent" numberOfLines={1} style={{ flex: 1 }}>
            {describeDateRange(range)}
          </AppText>
          <Button label="Clear" variant="text" size="small" onPress={onClearRange} />
        </View>
      ) : null}
      <Segment<TypeFilter> options={typeOptions} value={filter.type} onChange={setType} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
      >
        <Chip
          label={filter.type === 'all' ? 'All categories' : 'All'}
          selected={filter.category === 'all'}
          onPress={() => onFilterChange(current => ({ ...current, category: 'all' }))}
        />
        {chipCategories.map(category => (
          <Chip
            key={`${category.type}:${category.key}`}
            label={category.label}
            emoji={category.emoji}
            selected={filter.category === category.key}
            onPress={() => pickCategory(category)}
          />
        ))}
      </ScrollView>
    </>
  );
}
