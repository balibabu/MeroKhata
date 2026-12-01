import { View } from 'react-native';
import { withAlpha } from '@/theme/colors';
import { AppText } from './AppText';

interface EmojiBadgeProps {
  emoji: string;
  color: string;
  size?: number;
  radius?: number;
}

export function EmojiBadge({ emoji, color, size = 42, radius = 14 }: EmojiBadgeProps) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: withAlpha(color, 0.15),
        alignItems: 'center',
        justifyContent: 'center',
      }}
      accessibilityElementsHidden
    >
      <AppText style={{ fontSize: size * 0.5, lineHeight: size * 0.6 }}>{emoji}</AppText>
    </View>
  );
}
