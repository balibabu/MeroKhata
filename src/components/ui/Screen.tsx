import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';

export const TAB_BAR_SPACE = 66 + 14 + 14;

interface ScreenProps {
  children: ReactNode;
  bottomPadding?: number;
  contentStyle?: StyleProp<ViewStyle>;
  header?: ReactNode;
  scroll?: boolean;
}

export function Screen({
  children,
  bottomPadding = TAB_BAR_SPACE,
  contentStyle,
  header,
  scroll = true,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const contentContainerStyle = [
    {
      paddingHorizontal: theme.space.screen,
      paddingTop: insets.top + 10,
      paddingBottom: bottomPadding + insets.bottom,
    },
    contentStyle,
  ];

  if (!scroll) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        {header}
        <View style={[contentContainerStyle, { flex: 1 }]}>{children}</View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      {header}
      <ScrollView
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
      >
        {children}
      </ScrollView>
    </View>
  );
}
