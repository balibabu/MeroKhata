import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, Icon, Sheet } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import {
  addMonths,
  dayKey,
  daysInMonth,
  isSameDay,
  monthNames,
  startOfDay,
  startOfMonth,
  weekdayNames,
} from '@/lib/dates';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';

const GRID_SIZE = 42;

export function DatePickerSheet() {
  const { datePick } = useSheets();
  const { dismiss } = useBottomSheetModal();
  const { colors } = useTheme();
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(new Date()));

  useEffect(() => {
    if (datePick) {
      setViewMonth(startOfMonth(datePick.current));
    }
  }, [datePick]);

  const today = new Date();
  const selected = datePick?.current ?? today;
  const firstWeekday = startOfMonth(viewMonth).getDay();
  const days = daysInMonth(viewMonth.getFullYear(), viewMonth.getMonth());

  const choose = (date: Date) => {
    if (datePick) {
      datePick.onPick(startOfDay(date));
    }
    dismiss(SHEET_NAMES.date);
  };

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= days; day++) {
    cells.push(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day));
  }
  while (cells.length < GRID_SIZE) {
    cells.push(null);
  }

  return (
    <Sheet name={SHEET_NAMES.date} title="Pick a date" scroll={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label="Previous month" icon="chevronLeft" onPress={() => setViewMonth(addMonths(viewMonth, -1))} />
        <AppText variant="title">
          {monthNames[viewMonth.getMonth()]} {viewMonth.getFullYear()}
        </AppText>
        <IconButton label="Next month" icon="chevronRight" onPress={() => setViewMonth(addMonths(viewMonth, 1))} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {weekdayNames.map(name => (
          <AppText key={name} variant="axis" color="muted" style={{ flex: 1, textAlign: 'center' }}>
            {name}
          </AppText>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((date, index) => {
          if (!date) {
            return <View key={`blank-${index}`} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 3 }} />;
          }
          const isSelected = isSameDay(date, selected);
          const isToday = isSameDay(date, today);
          return (
            <View key={dayKey(date)} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 3 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={date.toDateString()}
                accessibilityState={{ selected: isSelected }}
                onPress={() => choose(date)}
                style={{
                  flex: 1,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isSelected ? colors.accent : 'transparent',
                  borderWidth: isToday && !isSelected ? 1 : 0,
                  borderColor: colors.accent,
                }}
              >
                <AppText variant="bodyStrong" color={isSelected ? colors.accentOn : colors.ink}>
                  {date.getDate()}
                </AppText>
              </Pressable>
            </View>
          );
        })}
      </View>
      <Button
        label="Today"
        variant="ghost"
        onPress={() => choose(today)}
        disabled={isSameDay(selected, today)}
      />
    </Sheet>
  );
}

function IconButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: 'chevronLeft' | 'chevronRight';
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={{
        width: 38,
        height: 38,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <Icon name={icon} size={20} color="ink" />
    </Pressable>
  );
}
