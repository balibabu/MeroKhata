import { View } from 'react-native';
import { AppText, Segment } from '@/components';
import { usePreferences } from '@/state/PreferencesProvider';
import type { ThemePreference } from '@/theme/theme';

const options: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function AppearanceSection() {
  const { theme, setTheme } = usePreferences();
  return (
    <View style={{ gap: 10 }}>
      <AppText variant="bodyStrong">Appearance</AppText>
      <Segment<ThemePreference> options={options} value={theme} onChange={setTheme} />
    </View>
  );
}
