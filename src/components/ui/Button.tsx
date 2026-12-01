import { ActivityIndicator, Pressable, type StyleProp, ViewStyle } from 'react-native';
import type { IconName } from '@/icons/paths';
import { useTheme } from '@/theme/ThemeContext';
import { Icon } from './Icon';
import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'text';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  trailingIcon?: IconName;
  size?: 'regular' | 'small';
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
  trailingIcon,
  size = 'regular',
  style,
}: ButtonProps) {
  const theme = useTheme();
  const { colors, radius } = theme;
  const isSmall = size === 'small';
  const height = isSmall ? 36 : 50;
  const palette: Record<ButtonVariant, { background: string; foreground: string; border: string }> = {
    primary: { background: colors.accent, foreground: colors.accentOn, border: colors.accent },
    ghost: { background: colors.card, foreground: colors.ink, border: colors.line },
    danger: { background: 'transparent', foreground: colors.expense, border: colors.expense },
    text: { background: 'transparent', foreground: colors.accent, border: 'transparent' },
  };
  const current = palette[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        {
          height,
          borderRadius: radius.input,
          backgroundColor: current.background,
          borderWidth: variant === 'primary' || variant === 'text' ? 0 : 1,
          borderColor: current.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingHorizontal: isSmall ? 14 : 18,
          opacity: inactive ? 0.55 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={current.foreground} />
      ) : icon ? (
        <Icon name={icon} size={isSmall ? 16 : 18} color={current.foreground} />
      ) : null}
      <AppText
        variant={isSmall ? 'segment' : 'button'}
        color={current.foreground}
        numberOfLines={1}
      >
        {label}
      </AppText>
      {trailingIcon && !loading ? (
        <Icon name={trailingIcon} size={isSmall ? 16 : 18} color={current.foreground} />
      ) : null}
    </Pressable>
  );
}
