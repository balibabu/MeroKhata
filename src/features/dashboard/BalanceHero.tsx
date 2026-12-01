import { View, useWindowDimensions } from 'react-native';
import { AppText } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { formatMoney } from '@/lib/money';
import type { CurrencyCode } from '@/data/currencies';
import { buildInsight, type Summary } from '@/utils/aggregate';

interface BalanceHeroProps {
  summary: Summary;
  currency: CurrencyCode;
}

const STRIPE_WIDTH = 12;

export function BalanceHero({ summary, currency }: BalanceHeroProps) {
  const theme = useTheme();
  const { colors, radius, space } = theme;
  const { width } = useWindowDimensions();
  const insight = buildInsight(summary);
  const stripeCount = Math.ceil(width / STRIPE_WIDTH) + 1;

  return (
    <View
      style={{
        borderRadius: radius.hero,
        paddingVertical: 20,
        paddingHorizontal: space.screen,
        backgroundColor: colors.heroBg,
        overflow: 'hidden',
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          flexDirection: 'row',
        }}
      >
        {Array.from({ length: stripeCount }, (_, index) => (
          <View
            key={index}
            style={{
              width: 2,
              marginRight: STRIPE_WIDTH - 2,
              backgroundColor: colors.heroFg,
              opacity: 0.08,
            }}
          />
        ))}
      </View>
      <AppText variant="label" color={colors.heroFg} style={{ opacity: 0.8 }}>
        Net balance, {summary.range.label}
      </AppText>
      <AppText
        variant="display"
        color={colors.heroFg}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        adjustsFontSizeToFit
        style={{ marginVertical: 4 }}
      >
        {formatMoney(summary.net, currency)}
      </AppText>
      <AppText variant="label" color={colors.heroFg} style={{ opacity: 0.8 }}>
        {insight.text}
      </AppText>
    </View>
  );
}
