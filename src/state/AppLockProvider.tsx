import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import {
  clearBiometricUnlock,
  clearPin,
  readPin,
  readLockSettings,
  saveBiometricUnlock,
  savePin,
  supportsBiometrics,
  unlockWithBiometrics,
  type LockSettings,
} from '@/services/keychain';

export type LockStatus = 'loading' | 'ready';
export type PinAttempt = 'unlocked' | 'wrong' | 'unreadable';

export interface AppLockContextValue {
  settings: LockSettings;
  status: LockStatus;
  locked: boolean;
  biometricsAvailable: boolean;
  enable: (pin: string, biometrics: boolean) => Promise<void>;
  disable: () => Promise<void>;
  setBiometrics: (enabled: boolean) => Promise<void>;
  changePin: (pin: string) => Promise<void>;
  verify: (pin: string) => Promise<boolean>;
  unlockWithPin: (pin: string) => Promise<PinAttempt>;
  unlockBiometrically: () => Promise<boolean>;
  unlock: () => void;
}

const disabledSettings: LockSettings = { enabled: false, biometrics: false };

const AppLockContext = createContext<AppLockContextValue>({
  settings: disabledSettings,
  status: 'loading',
  locked: false,
  biometricsAvailable: false,
  enable: async () => {},
  disable: async () => {},
  setBiometrics: async () => {},
  changePin: async () => {},
  verify: async () => false,
  unlockWithPin: async () => 'wrong',
  unlockBiometrically: async () => false,
  unlock: () => {},
});

export function AppLockProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<LockSettings>(disabledSettings);
  const [status, setStatus] = useState<LockStatus>('loading');
  const [locked, setLocked] = useState(false);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);

  useEffect(() => {
    readLockSettings()
      .then(next => {
        setSettings(next);
        if (next.enabled) {
          setLocked(true);
        }
      })
      .catch(() => setSettings(disabledSettings))
      .finally(() => setStatus('ready'));
    supportsBiometrics()
      .then(setBiometricsAvailable)
      .catch(() => setBiometricsAvailable(false));
  }, []);

  useEffect(() => {
    if (!settings.enabled) {
      return;
    }
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') {
        setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [settings.enabled]);

  const enable = useCallback(async (pin: string, biometrics: boolean) => {
    await savePin(pin);
    if (biometrics) {
      await saveBiometricUnlock(pin);
    } else {
      await clearBiometricUnlock();
    }
    setSettings({ enabled: true, biometrics });
  }, []);

  const disable = useCallback(async () => {
    await Promise.all([clearPin(), clearBiometricUnlock()]);
    setSettings(disabledSettings);
    setLocked(false);
  }, []);

  const setBiometrics = useCallback(
    async (enabled: boolean) => {
      if (enabled) {
        const pin = await readPin();
        if (!pin) {
          throw new Error('Set a PIN before enabling biometrics.');
        }
        await saveBiometricUnlock(pin);
      } else {
        await clearBiometricUnlock();
      }
      setSettings(current => ({ ...current, biometrics: enabled }));
    },
    [],
  );

  const changePin = useCallback(
    async (pin: string) => {
      await savePin(pin);
      if (settings.biometrics) {
        await saveBiometricUnlock(pin);
      }
    },
    [settings.biometrics],
  );

  const readStoredPin = useCallback(async (): Promise<{ stored: string | null; readable: boolean }> => {
    try {
      return { stored: await readPin(), readable: true };
    } catch {
      return { stored: null, readable: false };
    }
  }, []);

  const verify = useCallback(
    async (pin: string) => {
      const { stored } = await readStoredPin();
      return stored !== null && stored === pin;
    },
    [readStoredPin],
  );

  const unlockWithPin = useCallback(
    async (pin: string): Promise<PinAttempt> => {
      const { stored, readable } = await readStoredPin();
      if (readable && stored === pin) {
        setLocked(false);
        return 'unlocked';
      }
      return readable ? 'wrong' : 'unreadable';
    },
    [readStoredPin],
  );

  const unlockBiometrically = useCallback(async () => {
    if (!settings.enabled || !settings.biometrics) {
      return false;
    }
    const pin = await unlockWithBiometrics(
      'Unlock MeroKhata',
      'Use your fingerprint or face to continue',
    );
    if (!pin) {
      return false;
    }
    const ok = await verify(pin);
    if (ok) {
      setLocked(false);
    }
    return ok;
  }, [settings.enabled, settings.biometrics, verify]);

  const unlock = useCallback(() => setLocked(false), []);

  return (
    <AppLockContext.Provider
      value={{
        settings,
        status,
        locked,
        biometricsAvailable,
        enable,
        disable,
        setBiometrics,
        changePin,
        verify,
        unlockWithPin,
        unlockBiometrically,
        unlock,
      }}
    >
      {children}
    </AppLockContext.Provider>
  );
}

export function useAppLock(): AppLockContextValue {
  return useContext(AppLockContext);
}
