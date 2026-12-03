import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { parseAnswer } from '@/utils/answerText';
import { useTheme } from '@/theme/ThemeContext';

export function AnswerText({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {parseAnswer(text).map((block, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: 8 }}>
          {block.kind === 'bullet' ? (
            <AppText variant="body" color={theme.colors.muted} style={{ width: 10 }}>
              •
            </AppText>
          ) : null}
          <AppText variant="body" style={{ flex: 1 }}>
            {block.segments.map((segment, segmentIndex) =>
              segment.bold ? (
                <AppText key={segmentIndex} variant="bodyStrong">
                  {segment.text}
                </AppText>
              ) : (
                <AppText key={segmentIndex} variant="body">
                  {segment.text}
                </AppText>
              ),
            )}
          </AppText>
        </View>
      ))}
    </View>
  );
}
