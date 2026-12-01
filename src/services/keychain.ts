import Keychain, { type ACCESSIBLE, type ACCESS_CONTROL } from 'react-native-keychain';
import type { Result, UserCredentials } from 'react-native-keychain';

const PIN_SERVICE = 'com.balibabu.merokhata.pin';
const BIOMETRIC_SERVICE = 'com.balibabu.merokhata.biometric';
const USERNAME = 'app-lock';

export interface LockSettings {
  enabled: boolean;
  biometrics: boolean;
}

export const lockSettingsDisabled: LockSettings = { enabled: false, biometrics: false };

const ACCESSIBLE_DEVICE: ACCESSIBLE = Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY;
const BIOMETRY_CONTROL: ACCESS_CONTROL = Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET;

function decodePin(credentials: UserCredentials | false): string | null {
  if (!credentials) {
    return null;
  }
  return credentials.password;
}

export async function savePin(pin: string): Promise<Result | false> {
  return Keychain.setGenericPassword(USERNAME, pin, {
    service: PIN_SERVICE,
    accessible: ACCESSIBLE_DEVICE,
  });
}

export async function readPin(): Promise<string | null> {
  return decodePin(await Keychain.getGenericPassword({ service: PIN_SERVICE }));
}

export async function clearPin(): Promise<boolean> {
  return Keychain.resetGenericPassword({ service: PIN_SERVICE });
}

export async function hasPin(): Promise<boolean> {
  return Keychain.hasGenericPassword({ service: PIN_SERVICE });
}

export async function saveBiometricUnlock(pin: string): Promise<Result | false> {
  return Keychain.setGenericPassword(USERNAME, pin, {
    service: BIOMETRIC_SERVICE,
    accessible: ACCESSIBLE_DEVICE,
    accessControl: BIOMETRY_CONTROL,
  });
}

export async function clearBiometricUnlock(): Promise<boolean> {
  return Keychain.resetGenericPassword({ service: BIOMETRIC_SERVICE });
}

export async function unlockWithBiometrics(title: string, subtitle: string): Promise<string | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: BIOMETRIC_SERVICE,
      authenticationPrompt: { title, subtitle, cancel: 'Use PIN' },
    });
    return decodePin(credentials);
  } catch {
    return null;
  }
}

export async function hasBiometricUnlock(): Promise<boolean> {
  return Keychain.hasGenericPassword({ service: BIOMETRIC_SERVICE });
}

export async function supportsBiometrics(): Promise<boolean> {
  const type = await Keychain.getSupportedBiometryType();
  return type !== null;
}

export async function readLockSettings(): Promise<LockSettings> {
  const [hasStoredPin, biometric] = await Promise.all([
    hasPin().catch(() => true),
    hasBiometricUnlock().catch(() => false),
  ]);
  if (!hasStoredPin) {
    return lockSettingsDisabled;
  }
  return { enabled: true, biometrics: biometric };
}
