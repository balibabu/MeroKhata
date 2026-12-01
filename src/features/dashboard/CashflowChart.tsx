import { useEffect } from 'react';
import { Fragment } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppText } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { formatMoney } from '@/lib/money';
import type { CurrencyCode } from '@/data/currencies';
import type { BucketTotals } from '@/utils/aggregate';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const CHART_HEIGHT = 130;
const HORIZONTAL_INSET = 20;
const CARD_PADDING = 16;

interface BarProps {
  x: number;
  width: number;
  height: number;
  color: string;
  progress: { value: number };
}

function Bar({ x, width, height, color, progress }: BarProps) {
  const animatedProps = useAnimatedProps(() => {
    const scaled = Math.max(0, height * progress.value);
    return { height: scaled, y: CHART_HEIGHT - scaled };
  });
  return <AnimatedRect x={x} y={CHART_HEIGHT} width={width} height={0} rx={3} fill={color} animatedProps={animatedProps} />;
}

interface CashflowChartProps {
  buckets: BucketTotals[];
  currency: CurrencyCode;
}

export function CashflowChart({ buckets, currency }: CashflowChartProps) {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = Math.max(200, windowWidth - 2 * HORIZONTAL_INSET - 2 * CARD_PADDING);
  const progress = useSharedValue(0);
  const signature = buckets.map(bucket => `${bucket.key}:${bucket.income}:${bucket.expense}`).join('|');

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [signature, progress]);

  const max = Math.max(1, ...buckets.flatMap(bucket => [bucket.income, bucket.expense]));
  const slot = chartWidth / Math.max(1, buckets.length);
  const barWidth = Math.min(12, slot / 3);
  const hasData = buckets.some(bucket => bucket.income > 0 || bucket.expense > 0);

  return (
    <View style={{ marginTop: 10 }}>
      <AppText variant="axis" color="muted">
        {formatMoney(max, currency, { compact: true })}
      </AppText>
      <View>
        <Svg width={chartWidth} height={CHART_HEIGHT} viewBox={`0 0 ${chartWidth} ${CHART_HEIGHT}`}>
          {[0, 0.5, 1].map(ratio => (
            <Line
              key={ratio}
              x1={0}
              x2={chartWidth}
              y1={CHART_HEIGHT * ratio}
              y2={CHART_HEIGHT * ratio}
              stroke={theme.colors.line}
              strokeWidth={1}
            />
          ))}
          {buckets.map((bucket, index) => {
            const center = slot * index + slot / 2;
            return (
              <Fragment key={bucket.key}>
                <Bar
                  x={center - barWidth - 1}
                  width={barWidth}
                  height={(bucket.income / max) * CHART_HEIGHT}
                  color={theme.colors.income}
                  progress={progress}
                />
                <Bar
                  x={center + 1}
                  width={barWidth}
                  height={(bucket.expense / max) * CHART_HEIGHT}
                  color={theme.colors.expense}
                  progress={progress}
                />
              </Fragment>
            );
          })}
        </Svg>
        {!hasData ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="label" color="muted">
              No activity in this period
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 4 }}>
        {buckets.map(bucket => (
          <AppText key={bucket.key} variant="axis" color="muted" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
            {bucket.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}
