import { View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText, Icon } from '@/components';
import { useSyncStatus } from '@/state/SyncStatus';
import { useTheme } from '@/theme/ThemeContext';

export function SyncBanner({ style }: { style?: StyleProp<ViewStyle> }) {
  const { mode, pending } = useSyncStatus();
  const theme = useTheme();

  if (mode === 'settled') {
    return null;
  }

  const offline = mode === 'offline';

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: theme.radius.input,
          borderWidth: 1,
          borderColor: theme.colors.line,
          backgroundColor: theme.colors.card,
        },
        style,
      ]}
    >
      <Icon name={offline ? 'wifiOff' : 'cloud'} size={18} color="muted" />
      <AppText variant="label" color="muted" style={{ flex: 1 }}>
        {offline
          ? 'Offline. Changes stay on this phone and sync when you are back online.'
          : `Syncing ${pending} ${pending === 1 ? 'change' : 'changes'}…`}
      </AppText>
    </View>
  );
}
