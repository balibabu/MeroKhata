import { Pressable, View, type StyleProp, ViewStyle } from 'react-native';
import { useThemedStyles, useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Segment<T extends string>({
  options,
  value,
  onChange,
  disabled,
  style,
}: SegmentProps<T>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(theme => ({
    container: {
      flexDirection: 'row',
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.line,
      borderRadius: theme.radius.input,
      padding: 3,
      gap: 2,
    },
    option: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 4,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    active: {
      backgroundColor: theme.colors.ink,
    },
  }));

  return (
    <View style={[styles.container, style]}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={[styles.option, active && styles.active, disabled && { opacity: 0.5 }]}
          >
            <AppText variant="segment" color={active ? colors.bg : colors.muted} numberOfLines={1}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
