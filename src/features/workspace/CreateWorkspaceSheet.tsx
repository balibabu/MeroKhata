import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { AppText, Button, Input, Sheet, useToast } from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { useTheme } from '@/theme/ThemeContext';
import { currencies, defaultCurrency, type CurrencyCode } from '@/data/currencies';
import { workspaceEmojis } from '@/data/emojis';
import { describeError } from '@/lib/errors';
import { goToDashboard } from '@/navigation/refs';
import { createWorkspace } from '@/services/firestore/workspaces';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { SHEET_NAMES } from '@/features/shell/SheetsContext';

export function CreateWorkspaceSheet() {
  const theme = useTheme();
  const toast = useToast();
  const { dismiss } = useBottomSheetModal();
  const { user, profile } = useAuth();
  const { selectWorkspace } = useWorkspaces();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(workspaceEmojis[0]);
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setName('');
    setEmoji(workspaceEmojis[0]);
    setCurrency(defaultCurrency);
    setError(null);
    setBusy(false);
  };

  const create = async () => {
    if (!user) {
      return;
    }
    if (!name.trim()) {
      setError('Give your workspace a name.');
      return;
    }
    setBusy(true);
    try {
      const id = await createWorkspace(
        { name, emoji, currency },
        { uid: user.uid, displayName: profile?.displayName || user.displayName || 'Owner' },
      );
      selectWorkspace(id);
      dismiss(SHEET_NAMES.createWorkspace);
      reset();
      goToDashboard();
      toast.show('Workspace created');
    } catch (err) {
      setError(describeError(err));
      setBusy(false);
    }
  };

  return (
    <Sheet name={SHEET_NAMES.createWorkspace} title="New workspace" onDismiss={reset}>
      <Input
        label="Name"
        placeholder="e.g. Household"
        value={name}
        onChangeText={setName}
        autoFocus
        returnKeyType="done"
        maxLength={40}
      />
      <View style={{ gap: 6 }}>
        <AppText variant="label" color="muted">
          Icon
        </AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
        >
          {workspaceEmojis.map(option => {
            const selected = option === emoji;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setEmoji(option)}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? theme.colors.accentSoft : theme.colors.card,
                  borderWidth: 1,
                  borderColor: selected ? theme.colors.accent : theme.colors.line,
                }}
              >
                <AppText style={{ fontSize: 22, lineHeight: 26 }}>{option}</AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <View style={{ gap: 6 }}>
        <AppText variant="label" color="muted">
          Currency
        </AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
        >
          {currencies.map(option => (
            <Pressable
              key={option.code}
              accessibilityRole="button"
              accessibilityState={{ selected: option.code === currency }}
              onPress={() => setCurrency(option.code)}
              style={{
                paddingHorizontal: 13,
                paddingVertical: 8,
                borderRadius: 999,
                borderWidth: 1,
                borderColor:
                  option.code === currency ? theme.colors.accent : theme.colors.line,
                backgroundColor:
                  option.code === currency ? theme.colors.accent : theme.colors.card,
              }}
            >
              <AppText
                variant="chip"
                color={option.code === currency ? theme.colors.accentOn : theme.colors.ink}
              >
                {option.code} · {option.symbol}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {error ? (
        <AppText variant="label" color="expense">
          {error}
        </AppText>
      ) : null}
      <Button label="Create workspace" onPress={create} loading={busy} style={{ marginTop: 4 }} />
    </Sheet>
  );
}
