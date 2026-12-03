import { Pressable, View } from 'react-native';
import { ActivityIndicator } from 'react-native';
import { Card } from '@/components/ui/Card';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { AnswerText } from './AnswerText';
import { ToolSteps } from './ToolSteps';
import type { ChatMessage } from './types';

interface MessageBubbleProps {
  message: ChatMessage;
  onRetry?: () => void;
}

export function MessageBubble({ message, onRetry }: MessageBubbleProps) {
  const theme = useTheme();
  const { colors } = theme;

  if (message.role === 'user') {
    return (
      <View style={{ alignItems: 'flex-end' }}>
        <View
          style={{
            maxWidth: '85%',
            backgroundColor: colors.accent,
            borderTopLeftRadius: 18,
            borderTopRightRadius: 18,
            borderBottomLeftRadius: 18,
            borderBottomRightRadius: 6,
            paddingHorizontal: 14,
            paddingVertical: 10,
          }}
        >
          <AppText variant="body" color={colors.accentOn}>
            {message.text}
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      {message.steps.length > 0 ? <ToolSteps steps={message.steps} /> : null}
      {message.pending && !message.text ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
          <ActivityIndicator size="small" color={colors.accent} />
          <AppText variant="label" color={colors.muted}>
            {message.steps.length > 0 ? 'Working on it…' : 'Thinking…'}
          </AppText>
        </View>
      ) : null}
      {message.text ? (
        <Card>
          <AnswerText text={message.text} />
        </Card>
      ) : null}
      {message.error ? (
        <Card style={{ borderWidth: 1, borderColor: colors.expense }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="alert" size={18} color={colors.expense} />
            <AppText variant="bodyStrong">Could not answer</AppText>
          </View>
          <AppText variant="label" color={colors.muted}>
            {message.error}
          </AppText>
          {onRetry ? (
            <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
              <AppText variant="label" color={colors.accent}>
                Try again
              </AppText>
            </Pressable>
          ) : null}
        </Card>
      ) : null}
    </View>
  );
}
