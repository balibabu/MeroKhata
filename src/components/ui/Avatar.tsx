import { View } from 'react-native';
import { getInitials } from '@/utils/initials';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';

interface AvatarProps {
  name: string;
  email?: string;
  size?: number;
}

export function Avatar({ name, email = '', size = 42 }: AvatarProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: theme.colors.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
      accessibilityElementsHidden
    >
      <AppText variant="bodyStrong" color={theme.colors.accent} style={{ fontSize: size * 0.38 }}>
        {getInitials(name, email)}
      </AppText>
    </View>
  );
}
