import { ActivityIndicator, View, type StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';

export function Spinner({
  label,
  size = 'large',
  style,
}: {
  label?: string;
  size?: 'small' | 'large';
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 }, style]}>
      <ActivityIndicator size={size} color={theme.colors.accent} />
      {label ? <AppText variant="label" color={theme.colors.muted}>{label}</AppText> : null}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[{ height: 1, backgroundColor: theme.colors.line }, style]} />;
}
