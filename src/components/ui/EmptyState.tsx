import { View, type StyleProp, ViewStyle } from 'react-native';
import type { IconName } from '@/icons/paths';
import { useTheme } from '@/theme/ThemeContext';
import { Button } from './Button';
import { Icon } from './Icon';
import { AppText } from './AppText';

interface EmptyStateProps {
  title: string;
  hint?: string;
  icon?: IconName;
  emoji?: string;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({ title, hint, icon = 'wallet', emoji, action, style }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={[{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 10, gap: 8 }, style]}>
      {emoji ? (
        <AppText style={{ fontSize: 40, lineHeight: 48 }}>{emoji}</AppText>
      ) : (
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            backgroundColor: theme.colors.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 6,
          }}
        >
          <Icon name={icon} size={26} color={theme.colors.accent} />
        </View>
      )}
      <AppText variant="bodyStrong" align="center">
        {title}
      </AppText>
      {hint ? (
        <AppText variant="label" color={theme.colors.muted} align="center">
          {hint}
        </AppText>
      ) : null}
      {action ? (
        <Button label={action.label} onPress={action.onPress} style={{ marginTop: 12 }} />
      ) : null}
    </View>
  );
}
