import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  type ViewStyle,
} from 'react-native';
import Reanimated, { useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, Input, Logo, useToast } from '@/components';
import { KEYBOARD_AVOID_BEHAVIOR } from '@/components/ui/sheetInsets';
import { useTheme } from '@/theme/ThemeContext';
import { useAppLock, type PinAttempt } from '@/state/AppLockProvider';
import { reauthenticate } from '@/services/auth';
import { describeError } from '@/lib/errors';
import { useSheets } from '@/features/shell/SheetsContext';
import { isCompletePin } from './pin';
import { PinField } from './PinField';

const SHAKE_RESET_MS = 350;

export function LockOverlay() {
  const { locked, settings, enable, disable } = useAppLock();
  const { openSetPin } = useSheets();
  const toast = useToast();
  const pendingReset = useRef<boolean | null>(null);

  useEffect(() => {
    if (locked || pendingReset.current === null) {
      return;
    }
    const biometrics = pendingReset.current;
    pendingReset.current = null;
    openSetPin(async pin => {
      try {
        await enable(pin, biometrics);
        toast.show('App lock turned on');
      } catch {
        toast.show('Could not turn on app lock');
      }
    });
  }, [locked, openSetPin, enable, toast]);

  const resetLock = useCallback(async (password: string) => {
    await reauthenticate(password);
    pendingReset.current = settings.biometrics;
    await disable();
  }, [settings.biometrics, disable]);

  return locked ? <LockScreen onReset={resetLock} /> : null;
}

type Failure = Extract<PinAttempt, 'wrong' | 'unreadable'>;

const failureMessages: Record<Failure, string> = {
  wrong: 'Incorrect PIN. Try again.',
  unreadable: "Couldn't read your saved PIN. Reset the app lock below.",
};

function LockScreen({ onReset }: { onReset: (password: string) => Promise<void> }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, biometricsAvailable, unlockWithPin, unlockBiometrically } = useAppLock();
  const [pin, setPin] = useState('');
  const [failure, setFailure] = useState<Failure | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [password, setPassword] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const biometricPrompted = useRef(false);
  const shake = useSharedValue(0);
  const biometricReady = settings.biometrics && biometricsAvailable;

  useEffect(() => {
    if (!biometricReady || biometricPrompted.current) {
      return;
    }
    biometricPrompted.current = true;
    unlockBiometrically();
  }, [biometricReady, unlockBiometrically]);

  const fail = (kind: Failure) => {
    setFailure(kind);
    setPin('');
    if (kind === 'unreadable') {
      return;
    }
    shake.value = withSequence(
      withTiming(-8, { duration: 60 }),
      withTiming(8, { duration: 60 }),
      withTiming(-4, { duration: 60 }),
      withTiming(0, { duration: 60 }),
    );
    setTimeout(() => setFailure(null), SHAKE_RESET_MS);
  };

  const submitPin = async (candidate: string) => {
    try {
      const attempt = await unlockWithPin(candidate);
      if (attempt === 'unlocked') {
        Keyboard.dismiss();
      } else {
        fail(attempt);
      }
    } catch {
      fail('unreadable');
    } finally {
      busyRef.current = false;
    }
  };

  const handlePinChange = (digits: string) => {
    if (busyRef.current) {
      return;
    }
    setFailure(null);
    setPin(digits);
    if (!isCompletePin(digits)) {
      return;
    }
    busyRef.current = true;
    void submitPin(digits);
  };

  const openRecovery = () => {
    setPin('');
    setFailure(null);
    setPassword('');
    setRecoveryError(null);
    setRecovering(true);
  };

  const submitRecovery = async () => {
    setRecoveryBusy(true);
    setRecoveryError(null);
    try {
      await onReset(password);
    } catch (err) {
      setRecoveryError(describeError(err));
    } finally {
      setRecoveryBusy(false);
    }
  };

  const containerStyle: ViewStyle = {
    flex: 1,
    backgroundColor: theme.colors.bg,
  };

  const contentStyle: ViewStyle = {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: recovering ? 'flex-start' : 'center',
    paddingHorizontal: 24,
    paddingTop: insets.top + (recovering ? 48 : 24),
    paddingBottom: insets.bottom + 24,
  };

  return (
    <Modal visible transparent={false} animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <KeyboardAvoidingView behavior={KEYBOARD_AVOID_BEHAVIOR} style={containerStyle}>
        <ScrollView
          contentContainerStyle={contentStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {recovering ? (
            <RecoveryForm
              password={password}
              onPasswordChange={setPassword}
              error={recoveryError}
              busy={recoveryBusy}
              onSubmit={submitRecovery}
              onBack={() => setRecovering(false)}
            />
          ) : (
            <>
              <Logo size={56} />
              <AppText variant="h2">Enter your PIN</AppText>
              <AppText variant="label" color="muted" align="center" style={{ marginTop: 4 }}>
                {biometricReady
                  ? 'Use your fingerprint or enter your PIN'
                  : 'Enter your 4-digit PIN to unlock'}
              </AppText>
              <Reanimated.View
                style={{ transform: [{ translateX: shake }], alignSelf: 'stretch', marginTop: 24 }}
              >
                <PinField
                  value={pin}
                  onValueChange={handlePinChange}
                  autoFocus={!biometricReady}
                  error={failure ? failureMessages[failure] : null}
                  accessibilityHint="Enter your 4-digit PIN to unlock"
                />
              </Reanimated.View>
              {biometricReady ? (
                <Button
                  label="Use biometrics"
                  variant="ghost"
                  icon="fingerprint"
                  onPress={unlockBiometrically}
                  style={{ marginTop: 28, alignSelf: 'stretch' }}
                />
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Forgot PIN"
                onPress={openRecovery}
                hitSlop={8}
                style={({ pressed }) => ({ marginTop: 20, opacity: pressed ? 0.7 : 1 })}
              >
                <AppText variant="body" color="accent">Forgot PIN? Sign in again</AppText>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function RecoveryForm({
  password,
  onPasswordChange,
  error,
  busy,
  onSubmit,
  onBack,
}: {
  password: string;
  onPasswordChange: (value: string) => void;
  error: string | null;
  busy: boolean;
  onSubmit: () => void;
  onBack: () => void;
}) {
  return (
    <>
      <Logo size={56} />
      <AppText variant="h2" style={{ marginTop: 16 }}>
        Forgot PIN
      </AppText>
      <AppText variant="label" color="muted" align="center" style={{ marginTop: 4 }}>
        Sign in with your account password to remove the PIN and set a new one.
      </AppText>
      <Input
        value={password}
        onChangeText={onPasswordChange}
        placeholder="Password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        autoFocus
        error={error}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        containerStyle={{ width: '100%', marginTop: 24 }}
      />
      <Button
        label="Reset app lock"
        onPress={onSubmit}
        loading={busy}
        disabled={!password}
        style={{ alignSelf: 'stretch' }}
      />
      <Button label="Back to PIN" variant="ghost" onPress={onBack} disabled={busy} />
    </>
  );
}
