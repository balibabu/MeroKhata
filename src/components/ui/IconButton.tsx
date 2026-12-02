import { Pressable, type StyleProp, ViewStyle } from 'react-native';
import type { IconName } from '@/icons/paths';
import { useTheme } from '@/theme/ThemeContext';
import { Icon } from './Icon';

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({ icon, label, onPress, disabled = false, size = 36, style }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: theme.radius.badgeSmall,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.card,
          borderWidth: 1,
          borderColor: theme.colors.line,
          opacity: pressed ? 0.7 : disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.56)} color="ink" />
    </Pressable>
  );
}
