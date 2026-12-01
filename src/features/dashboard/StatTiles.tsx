import { View } from 'react-native';
import { AppText } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { formatMoney } from '@/lib/money';
import type { CurrencyCode } from '@/data/currencies';
import type { Summary } from '@/utils/aggregate';

interface StatTilesProps {
  summary: Summary;
  currency: CurrencyCode;
}

export function StatTiles({ summary, currency }: StatTilesProps) {
  const { colors } = useTheme();
  const tiles = [
    { key: 'avg', label: 'Avg per day', value: formatMoney(summary.avgDailyExpense, currency, { compact: true }) },
    {
      key: 'top',
      label: 'Top spend',
      value: summary.topCategory
        ? `${summary.topCategory.category.emoji} ${summary.topCategory.category.label}`
        : 'None',
    },
    { key: 'count', label: 'Entries', value: String(summary.count) },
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
            padding: 12,
            gap: 2,
          }}
        >
          <AppText variant="label" color="muted" numberOfLines={1}>
            {tile.label}
          </AppText>
          <AppText variant="stat" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
            {tile.value}
          </AppText>
        </View>
      ))}
    </View>
  );
}
