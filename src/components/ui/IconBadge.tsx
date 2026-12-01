import { View } from 'react-native';
import type { ReactNode } from 'react';
import { withAlpha } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';

interface IconBadgeProps {
  color: string;
  size?: number;
  radius?: number;
  children: ReactNode;
}

export function IconBadge({ color, size = 42, radius = 14, children }: IconBadgeProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius ?? theme.radius.badge,
        backgroundColor: withAlpha(color, 0.14),
        alignItems: 'center',
        justifyContent: 'center',
      }}
      accessibilityElementsHidden
    >
      {children}
    </View>
  );
}
