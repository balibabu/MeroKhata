import { View } from 'react-native';
import { AppText } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { formatMoney } from '@/lib/money';
import type { CurrencyCode } from '@/data/currencies';
import type { CategoryTotal } from '@/utils/aggregate';

interface CategoryBreakdownProps {
  categories: CategoryTotal[];
  total: number;
  currency: CurrencyCode;
}

export function CategoryBreakdown({ categories, total, currency }: CategoryBreakdownProps) {
  const theme = useTheme();

  return (
    <View>
      <AppText variant="bodyStrong">Spending by category</AppText>
      {categories.length === 0 ? (
        <AppText variant="label" color="muted" style={{ marginTop: 8 }}>
          No spending in this period.
        </AppText>
      ) : (
        categories.map(item => (
          <View key={item.category.key} style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="body">
                {item.category.emoji} {item.category.label}
              </AppText>
              <AppText variant="bodyStrong">{formatMoney(item.total, currency)}</AppText>
            </View>
            <View
              style={{
                marginTop: 6,
                height: 8,
                borderRadius: 9,
                backgroundColor: theme.colors.line,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${total > 0 ? Math.min(100, (item.total / total) * 100) : 0}%`,
                  borderRadius: 9,
                  backgroundColor: item.category.color,
                }}
              />
            </View>
          </View>
        ))
      )}
    </View>
  );
}
