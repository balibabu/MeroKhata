import { ActivityIndicator, View } from 'react-native';
import { AppText, Icon } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import type { ToolStepView } from './types';

export function ToolSteps({ steps }: { steps: ToolStepView[] }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {steps.map(step => (
        <View key={step.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 18 }}>
          {step.status === 'running' ? (
            <ActivityIndicator size="small" color={theme.colors.accent} />
          ) : (
            <Icon
              name={step.status === 'done' ? 'check' : 'alert'}
              size={16}
              color={step.status === 'done' ? theme.colors.income : theme.colors.expense}
            />
          )}
          <AppText variant="label" color={theme.colors.muted} numberOfLines={1} style={{ flex: 1 }}>
            {step.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}
