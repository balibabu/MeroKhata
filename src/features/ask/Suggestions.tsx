import { View } from 'react-native';
import { AppText, Chip, Icon } from '@/components';
import { useTheme } from '@/theme/ThemeContext';

export const SUGGESTIONS = [
  'Where did I spend the most this month?',
  'How does this month compare to last month?',
  'My biggest expenses this year',
  'Who spent the most?',
  'What did I spend on last Saturday?',
];

interface SuggestionsProps {
  onPick: (text: string) => void;
}

export function Suggestions({ onPick }: SuggestionsProps) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, paddingVertical: 24 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 22,
          backgroundColor: theme.colors.accentSoft,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 6,
        }}
      >
        <Icon name="sparkle" size={30} color={theme.colors.accent} />
      </View>
      <AppText variant="h2" align="center">
        Ask about your money
      </AppText>
      <AppText variant="label" color={theme.colors.muted} align="center" style={{ paddingHorizontal: 12 }}>
        I look up your entries and answer from the numbers. Nothing is guessed.
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 14 }}>
        {SUGGESTIONS.map(suggestion => (
          <Chip key={suggestion} label={suggestion} onPress={() => onPick(suggestion)} />
        ))}
      </View>
    </View>
  );
}
