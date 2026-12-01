import { Pressable, View } from 'react-native';
import { AppText, Icon, Switch, useToast } from '@/components';
import { useAppLock } from '@/state/AppLockProvider';
import { useSheets } from '@/features/shell/SheetsContext';
import { useTheme } from '@/theme/ThemeContext';

export function AppLockSection() {
  const { colors } = useTheme();
  const toast = useToast();
  const {
    settings,
    biometricsAvailable,
    enable,
    disable,
    setBiometrics,
    changePin,
  } = useAppLock();
  const { openSetPin } = useSheets();

  const toggleLock = (on: boolean) => {
    if (!on) {
      disable()
        .then(() => toast.show('App lock turned off'))
        .catch(() => toast.show('Could not turn off app lock'));
      return;
    }
    openSetPin(async pin => {
      try {
        await enable(pin, false);
        toast.show('App lock turned on');
      } catch {
        toast.show('Could not turn on app lock');
      }
    });
  };

  const toggleBiometrics = (on: boolean) => {
    setBiometrics(on)
      .then(() => toast.show(on ? 'Biometric unlock turned on' : 'Biometric unlock turned off'))
      .catch((error: unknown) => toast.show(error instanceof Error ? error.message : 'Could not change biometrics'));
  };

  const change = () => {
    openSetPin(async pin => {
      try {
        await changePin(pin);
        toast.show('PIN updated');
      } catch {
        toast.show('Could not update PIN');
      }
    });
  };

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }}>
        <Icon name="lock" color="accent" />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong">App lock</AppText>
          <AppText variant="label" color="muted">
            Ask for a PIN when MeroKhata opens
          </AppText>
        </View>
        <Switch
          value={settings.enabled}
          onValueChange={toggleLock}
          accessibilityLabel="App lock"
        />
      </View>
      {settings.enabled ? (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 34 }}>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">Use biometrics</AppText>
              <AppText variant="label" color="muted">
                {biometricsAvailable
                  ? 'Unlock with your fingerprint or face'
                  : 'Not available on this device'}
              </AppText>
            </View>
            <Switch
              value={settings.biometrics}
              onValueChange={toggleBiometrics}
              disabled={!biometricsAvailable}
              accessibilityLabel="Use biometrics"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={change}
            style={({ pressed }) => [
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 14,
                paddingLeft: 34,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <AppText variant="bodyStrong" style={{ flex: 1 }}>
              Change PIN
            </AppText>
            <Icon name="chevronRight" size={20} color="ink" />
          </Pressable>
          <View style={{ height: 4, backgroundColor: colors.bg }} />
        </View>
      ) : null}
    </View>
  );
}
