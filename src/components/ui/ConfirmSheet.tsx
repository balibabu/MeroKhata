import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { describeError } from '@/lib/errors';
import { Button } from './Button';
import { Input } from './Input';
import { AppText } from './AppText';
import { SheetInputProvider } from './SheetInputContext';
import { SHEET_KEYBOARD_INPUT_MODE, useSheetBottomPadding } from './sheetInsets';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  icon?: 'alert' | 'lock';
}

export interface SecretPromptOptions extends ConfirmOptions {
  validate?: (secret: string) => Promise<string | null>;
}

interface ConfirmHandle {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  promptSecret: (options: SecretPromptOptions) => Promise<string | null>;
}

const ConfirmContext = createContext<ConfirmHandle | null>(null);

export function useConfirm(): ConfirmHandle {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return context;
}

type Pending =
  | { kind: 'confirm'; options: ConfirmOptions; resolve: (value: boolean) => void }
  | { kind: 'secret'; options: SecretPromptOptions; resolve: (value: string | null) => void };

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const ref = useRef<BottomSheetModal>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pendingRef = useRef<Pending | null>(null);

  const present = useCallback((next: Pending) => {
    pendingRef.current = next;
    setPending(next);
    setSecret('');
    setError(null);
    setBusy(false);
    ref.current?.present();
  }, []);

  const settle = useCallback((value: boolean | string | null) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    ref.current?.dismiss();
    if (!current) {
      return;
    }
    if (current.kind === 'confirm') {
      current.resolve(value === true);
    } else {
      current.resolve(typeof value === 'string' ? value : null);
    }
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>(resolve => present({ kind: 'confirm', options, resolve })),
    [present],
  );

  const promptSecret = useCallback(
    (options: SecretPromptOptions) =>
      new Promise<string | null>(resolve => present({ kind: 'secret', options, resolve })),
    [present],
  );

  const submitSecret = useCallback(async () => {
    const current = pendingRef.current;
    if (!current || current.kind !== 'secret' || busy) {
      return;
    }
    const validate = current.options.validate;
    if (!validate) {
      settle(secret);
      return;
    }
    setBusy(true);
    try {
      let problem: string | null;
      try {
        problem = await validate(secret);
      } catch (err) {
        problem = describeError(err);
      }
      if (pendingRef.current !== current) {
        return;
      }
      if (problem) {
        setError(problem);
        return;
      }
      settle(secret);
    } finally {
      setBusy(false);
    }
  }, [busy, secret, settle]);

  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = useSheetBottomPadding();

  return (
    <ConfirmContext.Provider value={{ confirm, promptSecret }}>
      {children}
      <BottomSheetModal
        ref={ref}
        name="confirm"
        stackBehavior="push"
        enableDynamicSizing
        enablePanDownToClose
        topInset={insets.top}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode={SHEET_KEYBOARD_INPUT_MODE}
        handleComponent={null}
        backgroundStyle={{
          backgroundColor: theme.colors.bg,
          borderTopLeftRadius: theme.radius.sheet,
          borderTopRightRadius: theme.radius.sheet,
        }}
        onDismiss={() => {
          if (pendingRef.current) {
            settle(null);
          }
        }}
      >
        <SheetInputProvider>
          <BottomSheetView
            style={{
              paddingHorizontal: theme.space.screen,
              paddingTop: 26,
              paddingBottom: bottomPadding,
              gap: 14,
            }}
          >
            <AppText variant="h2">{pending?.options.title}</AppText>
            {pending?.options.message ? (
              <AppText variant="body" color={theme.colors.muted}>
                {pending.options.message}
              </AppText>
            ) : null}
            {pending?.kind === 'secret' ? (
              <Input
                value={secret}
                onChangeText={text => {
                  setSecret(text);
                  setError(null);
                }}
                placeholder="Password"
                secureTextEntry
                toggleSecure
                autoCapitalize="none"
                autoComplete="current-password"
                autoFocus
                error={error}
                returnKeyType="done"
                onSubmitEditing={() => void submitSecret()}
              />
            ) : null}
            <Button
              label={pending?.options.confirmLabel ?? 'Confirm'}
              variant={pending?.options.danger ? 'danger' : 'primary'}
              disabled={pending?.kind === 'secret' && secret.length === 0}
              loading={busy}
              onPress={() => {
                if (pending?.kind === 'secret') {
                  void submitSecret();
                } else {
                  settle(true);
                }
              }}
            />
            <Button
              label={pending?.options.cancelLabel ?? 'Cancel'}
              variant="ghost"
              disabled={busy}
              onPress={() => settle(null)}
            />
          </BottomSheetView>
        </SheetInputProvider>
      </BottomSheetModal>
    </ConfirmContext.Provider>
  );
}
