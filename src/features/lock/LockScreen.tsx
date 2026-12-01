import { useEffect, useRef, useState } from 'react';
import { Modal, View } from 'react-native';
import Reanimated, { useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, Logo } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { useAppLock } from '@/state/AppLockProvider';
import { PIN_LENGTH, PinDots, PinPad } from './PinPad';

export function LockOverlay() {
  const { locked } = useAppLock();
  return locked ? <LockScreen /> : null;
}

function LockScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, biometricsAvailable, unlockWithPin, unlockBiometrically } = useAppLock();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const biometricPrompted = useRef(false);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!settings.biometrics || !biometricsAvailable || biometricPrompted.current) {
      return;
    }
    biometricPrompted.current = true;
    unlockBiometrically();
  }, [settings.biometrics, biometricsAvailable, unlockBiometrically]);

  const fail = () => {
    setError(true);
    shake.value = withSequence(
      withTiming(-8, { duration: 60 }),
      withTiming(8, { duration: 60 }),
      withTiming(-4, { duration: 60 }),
      withTiming(0, { duration: 60 }),
    );
    setTimeout(() => {
      setPin('');
      setError(false);
    }, 350);
  };

  const pushDigit = async (digit: string) => {
    if (busy || pin.length >= PIN_LENGTH) {
      return;
    }
    const next = pin + digit;
    setPin(next);
    if (next.length < PIN_LENGTH) {
      return;
    }
    setBusy(true);
    const ok = await unlockWithPin(next);
    setBusy(false);
    if (!ok) {
      fail();
    }
  };

  const backspace = () => {
    if (!busy) {
      setPin(current => current.slice(0, -1));
    }
  };

  return (
    <Modal visible transparent={false} animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
      >
        <Logo size={56} />
        <AppText variant="h2">Enter your PIN</AppText>
        <AppText variant="label" color="muted" style={{ marginTop: 4 }}>
          {settings.biometrics && biometricsAvailable
            ? 'Use your fingerprint or enter your PIN'
            : 'Enter your 4-digit PIN to unlock'}
        </AppText>
        <Reanimated.View style={{ transform: [{ translateX: shake }] }}>
          <PinDots count={pin.length} error={error} />
        </Reanimated.View>
        <View style={{ height: error ? 20 : 8, justifyContent: 'center' }}>
          {error ? <AppText variant="label" color="expense">Incorrect PIN. Try again.</AppText> : null}
        </View>
        <PinPad onDigit={pushDigit} onBackspace={backspace} disabled={busy} />
        {settings.biometrics && biometricsAvailable ? (
          <Button
            label="Use biometrics"
            variant="ghost"
            icon="fingerprint"
            onPress={unlockBiometrically}
            style={{ marginTop: 28, alignSelf: 'stretch' }}
          />
        ) : null}
      </View>
    </Modal>
  );
}
