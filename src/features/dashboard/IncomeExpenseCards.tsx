import { View } from 'react-native';
import { AppText, Icon, IconBadge } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { formatMoney } from '@/lib/money';
import type { CurrencyCode } from '@/data/currencies';
import type { Summary } from '@/utils/aggregate';

interface IncomeExpenseCardsProps {
  summary: Summary;
  currency: CurrencyCode;
}

export function IncomeExpenseCards({ summary, currency }: IncomeExpenseCardsProps) {
  const { colors } = useTheme();

  const tiles = [
    {
      key: 'income',
      label: 'Income',
      value: summary.income,
      color: colors.income,
      icon: 'arrowDown' as const,
    },
    {
      key: 'expense',
      label: 'Expense',
      value: summary.expense,
      color: colors.expense,
      icon: 'arrowUp' as const,
    },
  ];

  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {tiles.map(tile => (
        <View
          key={tile.key}
          style={{
            flex: 1,
            backgroundColor: colors.card,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: colors.line,
            padding: 16,
            gap: 2,
          }}
        >
          <IconBadge color={tile.color} size={34} radius={12}>
            <Icon name={tile.icon} size={18} color={tile.color} />
          </IconBadge>
          <AppText variant="label" color="muted" style={{ marginTop: 6 }}>
            {tile.label}
          </AppText>
          <AppText variant="value" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
            {formatMoney(tile.value, currency)}
          </AppText>
        </View>
      ))}
    </View>
  );
}
