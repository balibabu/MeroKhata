import { Pressable, View } from 'react-native';
import { AppText, EmojiBadge } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { getCategory } from '@/data/categories';
import { formatMoney } from '@/lib/money';
import type { CurrencyCode } from '@/data/currencies';
import type { Entry } from '@/models/entry';

interface EntryRowProps {
  entry: Entry;
  currency: CurrencyCode;
  first: boolean;
  onPress: (entry: Entry) => void;
}

export function EntryRow({ entry, currency, first, onPress }: EntryRowProps) {
  const { colors } = useTheme();
  const category = getCategory(entry.category, entry.type);
  const amountColor = entry.type === 'income' ? colors.income : colors.expense;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(entry)}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          borderTopWidth: first ? 0 : 1,
          borderTopColor: colors.line,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <EmojiBadge emoji={category.emoji} color={category.color} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {entry.note.trim() || category.label}
        </AppText>
        <AppText variant="label" color="muted" numberOfLines={1}>
          {category.label}
        </AppText>
      </View>
      <AppText variant="bodyStrong" color={amountColor} numberOfLines={1}>
        {formatMoney(entry.amount, currency, { sign: 'always' })}
      </AppText>
    </Pressable>
  );
}
