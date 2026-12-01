import { Text, type TextProps, type TextStyle } from 'react-native';
import { fontFamily, type FontVariant } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';

interface AppTextProps extends TextProps {
  variant?: FontVariant;
  color?: string;
  align?: TextStyle['textAlign'];
}

export function AppText({
  variant = 'body',
  color,
  align,
  style,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  const resolved =
    color && color in theme.colors
      ? theme.colors[color as keyof typeof theme.colors]
      : color ?? theme.colors.ink;
  return (
    <Text
      {...rest}
      style={[
        { fontFamily, ...theme.font(variant), color: resolved },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
