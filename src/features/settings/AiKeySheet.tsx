import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, Input, Sheet, useToast } from '@/components';
import { SHEET_NAMES } from '@/features/shell/SheetsContext';
import { describeError } from '@/lib/errors';
import { createGeminiClient } from '@/services/ai/gemini';
import { resolveModels } from '@/services/ai/models';
import { useAiSettings } from '@/state/AiSettingsProvider';
import { useTheme } from '@/theme/ThemeContext';

const KEY_URL = 'https://aistudio.google.com/app/apikey';

export function AiKeySheet() {
  const theme = useTheme();
  const { credential, enable } = useAiSettings();
  const { dismiss } = useBottomSheetModal();
  const toast = useToast();
  const client = useMemo(() => createGeminiClient(), []);
  const [key, setKey] = useState('');
  const [preferred, setPreferred] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setKey('');
    setPreferred(credential?.models[0] ?? '');
    setError(null);
  }, [credential]);

  const save = async () => {
    const trimmed = key.trim();
    if (!trimmed) {
      setError('Paste your Gemini API key.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const models = await resolveModels(client, trimmed, preferred.trim() || null);
      await enable({ key: trimmed, models });
      dismiss(SHEET_NAMES.aiKey);
      toast.show(`Ask AI is on · ${models[0]}`);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      name={SHEET_NAMES.aiKey}
      title={credential ? 'Gemini settings' : 'Connect Gemini'}
      onDismiss={() => {
        setKey('');
        setPreferred(credential?.models[0] ?? '');
        setError(null);
      }}
    >
      <AppText variant="label" color="muted">
        Paste a free API key from Google AI Studio. It is stored in this phone's Keystore and sent only to
        Google. On the free tier Google may use what it receives to improve its products.
      </AppText>
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(KEY_URL)} hitSlop={8}>
        <AppText variant="label" color={theme.colors.accent}>
          Get a free key at aistudio.google.com
        </AppText>
      </Pressable>
      <Input
        label="API key"
        value={key}
        onChangeText={text => {
          setKey(text);
          setError(null);
        }}
        placeholder="AIza…"
        secureTextEntry
        toggleSecure
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        leftIcon="key"
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <Input
        label="Model"
        value={preferred}
        onChangeText={setPreferred}
        placeholder="Picked automatically"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      {error ? (
        <AppText variant="label" color={theme.colors.expense}>
          {error}
        </AppText>
      ) : null}
      <Button
        label={busy ? 'Checking key…' : credential ? 'Save changes' : 'Verify and turn on'}
        onPress={save}
        loading={busy}
      />
    </Sheet>
  );
}
