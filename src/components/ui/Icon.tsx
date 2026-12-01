import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { StyleProp, ViewStyle } from 'react-native';
import { iconPaths, tallyLogoPath, type IconName } from '@/icons/paths';
import { useTheme } from '@/theme/ThemeContext';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}

export function Icon({ name, size = 22, color, strokeWidth = 2, style }: IconProps) {
  const theme = useTheme();
  const stroke = color && color in theme.colors ? theme.colors[color as keyof typeof theme.colors] : color ?? theme.colors.ink;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={style}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Path
        d={iconPaths[name]}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TallyMark({
  size = 30,
  color,
  strokeWidth = 2.4,
}: {
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const theme = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={tallyLogoPath}
        stroke={color ?? theme.colors.accentOn}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function Logo({ size = 56 }: { size?: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: theme.radius.logo,
        backgroundColor: theme.colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 22,
      }}
    >
      <TallyMark size={size * 0.54} color={theme.colors.accentOn} />
    </View>
  );
}
