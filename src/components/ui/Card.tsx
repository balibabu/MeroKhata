import { Pressable, View, type StyleProp, ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { useThemedStyles, useTheme } from '@/theme/ThemeContext';

interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({ children, onPress, padding, style, testID }: CardProps) {
  const theme = useTheme();
  const inset = padding ?? theme.space.card;
  const base: ViewStyle = {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: theme.colors.line,
    padding: inset,
  };
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [base, pressed && { opacity: 0.85 }, style]}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View testID={testID} style={[base, style]}>
      {children}
    </View>
  );
}

export function useCardStyles() {
  return useThemedStyles(theme => ({
    card: {
      backgroundColor: theme.colors.card,
      borderRadius: theme.radius.card,
      borderWidth: 1,
      borderColor: theme.colors.line,
    },
  }));
}
