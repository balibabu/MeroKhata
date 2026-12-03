import { useState } from 'react';
import { Pressable, TextInput, View, type ViewStyle } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import { fontFamily } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';

interface ComposerProps {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
  pending: boolean;
  canSend: boolean;
}

const MAX_QUESTION_LENGTH = 500;

export function Composer({ value, onChange, onSend, onStop, pending, canSend }: ComposerProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const action: ViewStyle = {
    width: 52,
    height: 52,
    borderRadius: theme.radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          minHeight: 52,
          borderRadius: theme.radius.input,
          borderWidth: 1,
          borderColor: focused ? theme.colors.accent : theme.colors.line,
          backgroundColor: theme.colors.card,
          paddingHorizontal: 16,
          boxShadow: focused ? `0 0 0 3px ${theme.colors.accentSoft}` : undefined,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Ask about your money…"
          placeholderTextColor={theme.colors.muted}
          multiline
          maxLength={MAX_QUESTION_LENGTH}
          enterKeyHint="send"
          accessibilityLabel="Your question"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            fontFamily,
            fontSize: 15,
            lineHeight: 20,
            color: theme.colors.ink,
            paddingTop: 15,
            paddingBottom: 15,
            maxHeight: 120,
          }}
        />
      </View>
      {pending ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Stop"
          onPress={onStop}
          style={({ pressed }) => [
            action,
            {
              backgroundColor: theme.colors.card,
              borderWidth: 1,
              borderColor: theme.colors.line,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Icon name="close" size={22} color={theme.colors.ink} />
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={onSend}
          style={({ pressed }) => [
            action,
            { backgroundColor: theme.colors.accent, opacity: !canSend ? 0.5 : pressed ? 0.85 : 1 },
          ]}
        >
          <Icon name="sparkle" size={24} color={theme.colors.accentOn} />
        </Pressable>
      )}
    </View>
  );
}
