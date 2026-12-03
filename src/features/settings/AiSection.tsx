import { Pressable, View } from 'react-native';
import { AppText, Icon, Switch, useConfirm, useToast } from '@/components';
import { useSheets } from '@/features/shell/SheetsContext';
import { describeAiCredential, useAiSettings } from '@/state/AiSettingsProvider';
import { useTheme } from '@/theme/ThemeContext';

export function AiSection() {
  const { colors } = useTheme();
  const toast = useToast();
  const dialogs = useConfirm();
  const { enabled, credential, disable } = useAiSettings();
  const { openAiKey } = useSheets();

  const toggle = async (on: boolean) => {
    if (on) {
      openAiKey();
      return;
    }
    const ok = await dialogs
      .confirm({
        title: 'Turn off Ask AI?',
        message: 'Your Gemini API key will be removed from this phone. You can add it again any time.',
        confirmLabel: 'Turn off',
        danger: true,
      })
      .catch(() => false);
    if (!ok) {
      return;
    }
    try {
      await disable();
      toast.show('Ask AI turned off');
    } catch {
      toast.show('Could not turn off Ask AI');
    }
  };

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }}>
        <Icon name="sparkle" color="accent" />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong">Ask AI</AppText>
          <AppText variant="label" color="muted" numberOfLines={1}>
            {enabled ? `Gemini · ${describeAiCredential(credential)}` : 'Ask Gemini about your entries'}
          </AppText>
        </View>
        <Switch value={enabled} onValueChange={toggle} accessibilityLabel="Ask AI" />
      </View>
      {enabled ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={openAiKey}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 14,
              paddingLeft: 34,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <AppText variant="bodyStrong" style={{ flex: 1 }}>
              Change key or model
            </AppText>
            <Icon name="chevronRight" size={20} color="ink" />
          </Pressable>
          <View style={{ height: 4, backgroundColor: colors.bg }} />
        </>
      ) : null}
    </View>
  );
}
