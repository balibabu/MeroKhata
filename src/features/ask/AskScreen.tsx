import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppText, Button, IconButton, Icon } from '@/components';
import { KEYBOARD_AVOID_BEHAVIOR } from '@/components/ui/sheetInsets';
import { SyncBanner } from '@/features/shell/SyncBanner';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/state/AuthProvider';
import { useAiSettings } from '@/state/AiSettingsProvider';
import { useConnectivity } from '@/state/SyncStatus';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { useTheme } from '@/theme/ThemeContext';
import { Composer } from './Composer';
import { MessageBubble } from './MessageBubble';
import { Suggestions } from './Suggestions';
import type { ChatMessage } from './types';
import { useAskConversation } from './useAskConversation';

export function AskScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const { workspaces, active } = useWorkspaces();
  const { user } = useAuth();
  const { credential } = useAiSettings();
  const connectivity = useConnectivity();
  const { messages, pending, send, stop, retry, reset } = useAskConversation({
    workspaces,
    uid: user?.uid ?? '',
    credential,
  });
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const offline = connectivity === 'offline';
  const ready = !!credential && !!user && workspaces.length > 0;
  const canSend = ready && draft.trim().length > 0 && !pending && !offline;

  const scrollToEnd = useCallback(() => listRef.current?.scrollToEnd({ animated: true }), []);

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', scrollToEnd);
    return () => subscription.remove();
  }, [scrollToEnd]);

  const submit = (text: string) => {
    if (!ready || !text.trim() || pending) {
      return;
    }
    send(text);
    setDraft('');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.bg }} behavior={KEYBOARD_AVOID_BEHAVIOR}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingTop: insets.top + 10,
          paddingHorizontal: theme.space.screen,
          paddingBottom: 10,
        }}
      >
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="sparkle" size={26} color="accent" />
          <View style={{ flex: 1 }}>
            <AppText variant="h2">Ask AI</AppText>
            {credential ? (
              <AppText variant="label" color="muted" numberOfLines={1}>
                {credential.models[0]}
                {active ? ` · ${active.name}` : ''}
              </AppText>
            ) : null}
          </View>
        </View>
        {messages.length > 0 ? (
          <Button label="New chat" variant="text" size="small" onPress={reset} disabled={pending} />
        ) : null}
        <IconButton icon="close" label="Close" onPress={navigation.goBack} />
      </View>
      {offline ? <SyncBanner style={{ marginHorizontal: theme.space.screen, marginBottom: 10 }} /> : null}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={message => message.id}
        renderItem={({ item, index }) => {
          const previous = messages[index - 1];
          const canRetry = !!item.error && !pending && !!previous && previous.role === 'user';
          return <MessageBubble message={item} onRetry={canRetry ? () => retry(item.id) : undefined} />;
        }}
        ListEmptyComponent={<Suggestions onPick={submit} />}
        contentContainerStyle={{
          paddingHorizontal: theme.space.screen,
          paddingTop: 8,
          paddingBottom: 12,
          flexGrow: 1,
        }}
        onContentSizeChange={scrollToEnd}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
      <View
        style={{
          paddingHorizontal: theme.space.screen,
          paddingTop: 8,
          paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 12),
        }}
      >
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={() => submit(draft)}
          onStop={stop}
          pending={pending}
          canSend={canSend}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
