import { Pressable, type StyleProp, ViewStyle } from 'react-native';
import { useThemedStyles, useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';

interface ChipProps {
  label: string;
  emoji?: string;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function Chip({ label, emoji, selected, onPress, style }: ChipProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(theme => ({
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 13,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.colors.line,
      backgroundColor: theme.colors.card,
    },
    selected: {
      backgroundColor: theme.colors.accent,
      borderColor: theme.colors.accent,
    },
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected, style]}
    >
      {emoji ? <AppText variant="chip">{emoji}</AppText> : null}
      <AppText variant="chip" color={selected ? colors.accentOn : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}
