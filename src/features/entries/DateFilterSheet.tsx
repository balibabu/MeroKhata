import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, Icon, Sheet } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { formatDateWithYear } from '@/lib/dates';
import { withDateBound, type DateBound, type DateRange } from '@/utils/dateRange';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';

const bounds: { bound: DateBound; label: string }[] = [
  { bound: 'from', label: 'From' },
  { bound: 'to', label: 'To' },
];

export function DateFilterSheet() {
  const { dateFilter, pickDate } = useSheets();
  const { dismiss } = useBottomSheetModal();
  const [draft, setDraft] = useState<DateRange | null>(null);

  useEffect(() => {
    if (dateFilter) {
      setDraft(dateFilter.range);
    }
  }, [dateFilter]);

  const apply = (next: DateRange | null) => {
    setDraft(next);
    dateFilter?.onChange(next);
  };

  const pick = (bound: DateBound) => {
    const other = bound === 'from' ? draft?.to : draft?.from;
    pickDate(draft?.[bound] ?? other ?? new Date(), date => apply(withDateBound(draft, bound, date)));
  };

  return (
    <Sheet name={SHEET_NAMES.dateFilter} title="Filter by date" scroll={false}>
      {bounds.map(({ bound, label }) => (
        <DateBoundRow key={bound} label={label} date={draft?.[bound] ?? null} onPress={() => pick(bound)} />
      ))}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Clear" variant="ghost" onPress={() => apply(null)} disabled={!draft} style={{ flex: 1 }} />
        <Button label="Done" onPress={() => dismiss(SHEET_NAMES.dateFilter)} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

function DateBoundRow({
  label,
  date,
  onPress,
}: {
  label: string;
  date: Date | null;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} date`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 56,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.card,
        paddingHorizontal: 14,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name="calendar" size={20} color="muted" />
      <View style={{ flex: 1 }}>
        <AppText variant="label" color="muted">
          {label}
        </AppText>
        <AppText variant="body">{date ? formatDateWithYear(date) : 'Any date'}</AppText>
      </View>
      <AppText variant="label" color="muted">
        Change
      </AppText>
    </Pressable>
  );
}
