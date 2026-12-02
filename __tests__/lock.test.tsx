import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Keyboard, Modal, Text, TextInput } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { SheetRegistryProvider } from '@/components/ui/SheetRegistry';
import { ToastProvider } from '@/components/ui/Toast';
import { SheetsProvider, useSheets, type SheetsContextValue } from '@/features/shell/SheetsContext';
import { AppLockProvider, useAppLock, type AppLockContextValue } from '@/state/AppLockProvider';
import { readLockSettings } from '@/services/keychain';
import { LockOverlay } from '@/features/lock/LockScreen';
import { SetPinSheet } from '@/features/lock/SetPinSheet';

const mockKeychain = {
  storedPin: '2468' as string | null,
  biometricEntry: false,
  readError: null as Error | null,
  getGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
  hasGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
  getSupportedBiometryType: jest.fn(),
};

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WhenUnlockedThisDeviceOnly' },
  ACCESS_CONTROL: { BIOMETRY_CURRENT_SET: 'biometryCurrentSet' },
  getGenericPassword: (options: unknown) => mockKeychain.getGenericPassword(options),
  setGenericPassword: (...args: unknown[]) => mockKeychain.setGenericPassword(...args),
  hasGenericPassword: (options: unknown) => mockKeychain.hasGenericPassword(options),
  resetGenericPassword: (options: unknown) => mockKeychain.resetGenericPassword(options),
  getSupportedBiometryType: () => mockKeychain.getSupportedBiometryType(),
}));

const mockAuth = { reauthenticate: jest.fn() };

jest.mock('@/services/auth', () => ({
  reauthenticate: (...args: unknown[]) => mockAuth.reauthenticate(...args),
  currentUser: () => null,
}));

const mockSheet = { present: jest.fn(), dismiss: jest.fn() };

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactLib = require('react');
  const { View: NativeView, TextInput: NativeTextInput } = require('react-native');
  const { createElement, forwardRef, useImperativeHandle } = ReactLib;
  return {
    BottomSheetModalProvider: ({ children }: { children: React.ReactNode }) => children,
    BottomSheetModal: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      useImperativeHandle(ref, () => ({ present: mockSheet.present, dismiss: mockSheet.dismiss }), []);
      return createElement(NativeView, { testID: 'sheet-modal' }, props.children);
    }),
    BottomSheetScrollView: ({ contentContainerStyle, children }: Record<string, unknown>) =>
      createElement(NativeView, { testID: 'sheet-scroll', style: contentContainerStyle }, children),
    BottomSheetView: ({ style, children }: Record<string, unknown>) =>
      createElement(NativeView, { testID: 'sheet-view', style }, children),
    BottomSheetTextInput: NativeTextInput,
    useBottomSheetModal: () => ({ dismiss: mockSheet.dismiss }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const PIN_SERVICE = 'com.balibabu.merokhata.pin';
const BIOMETRIC_SERVICE = 'com.balibabu.merokhata.biometric';

beforeEach(() => {
  mockKeychain.storedPin = '2468';
  mockKeychain.biometricEntry = false;
  mockKeychain.readError = null;
  for (const fn of [
    mockKeychain.getGenericPassword,
    mockKeychain.setGenericPassword,
    mockKeychain.hasGenericPassword,
    mockKeychain.resetGenericPassword,
    mockKeychain.getSupportedBiometryType,
  ]) {
    fn.mockReset();
  }
  mockKeychain.getGenericPassword.mockImplementation(async (options: { service: string }) => {
    if (mockKeychain.readError) {
      throw mockKeychain.readError;
    }
    if (options.service === BIOMETRIC_SERVICE) {
      return mockKeychain.biometricEntry
        ? { username: 'app-lock', password: mockKeychain.storedPin ?? '' }
        : false;
    }
    return mockKeychain.storedPin === null ? false : { username: 'app-lock', password: mockKeychain.storedPin };
  });
  mockKeychain.hasGenericPassword.mockImplementation(async (options: { service: string }) =>
    options.service === BIOMETRIC_SERVICE ? mockKeychain.biometricEntry : mockKeychain.storedPin !== null,
  );
  mockKeychain.setGenericPassword.mockImplementation(
    async (_username: string, password: string, options: { service: string }) => {
      if (options.service === BIOMETRIC_SERVICE) {
        mockKeychain.biometricEntry = true;
      } else {
        mockKeychain.storedPin = password;
      }
      return true;
    },
  );
  mockKeychain.resetGenericPassword.mockImplementation(async (options: { service: string }) => {
    if (options.service === BIOMETRIC_SERVICE) {
      mockKeychain.biometricEntry = false;
    } else {
      mockKeychain.storedPin = null;
    }
    return true;
  });
  mockKeychain.getSupportedBiometryType.mockImplementation(async () => null);
  mockAuth.reauthenticate.mockReset();
  jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {}).mockClear();
  mockSheet.present.mockReset();
  mockSheet.dismiss.mockReset();
});

const flush = () =>
  ReactTestRenderer.act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });

const wait = (ms: number) =>
  ReactTestRenderer.act(async () => {
    await new Promise(resolve => setTimeout(resolve, ms));
  });

function isPressable(node: ReactTestRenderer.ReactTestInstance) {
  const type = node.type as { displayName?: string; name?: string };
  if (typeof type === 'string') {
    return false;
  }
  return (type.displayName ?? type.name) === 'Pressable';
}

function textNodes(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  return renderer.root.findAll(
    node => node.type === Text && React.Children.toArray(node.props.children).join('') === text,
  );
}

function hasText(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  return textNodes(renderer, text).length > 0;
}

function pressText(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  const [node] = textNodes(renderer, label);
  if (!node) {
    throw new Error(`No text "${label}"`);
  }
  let cursor: ReactTestRenderer.ReactTestInstance | null = node;
  while (cursor && !isPressable(cursor)) {
    cursor = cursor.parent;
  }
  if (!cursor) {
    throw new Error(`No pressable for "${label}"`);
  }
  ReactTestRenderer.act(() => {
    cursor!.props.onPress();
  });
}

function input(renderer: ReactTestRenderer.ReactTestRenderer, placeholder?: string) {
  return renderer.root.find(
    node => node.type === TextInput && (placeholder === undefined || node.props.placeholder === placeholder),
  );
}

function lockPinInput(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findByType(Modal).find(node => node.type === TextInput);
}

function typePin(renderer: ReactTestRenderer.ReactTestRenderer, pin: string) {
  ReactTestRenderer.act(() => {
    lockPinInput(renderer).props.onChangeText(pin);
  });
}

function changeText(renderer: ReactTestRenderer.ReactTestRenderer, value: string, placeholder?: string) {
  ReactTestRenderer.act(() => {
    input(renderer, placeholder).props.onChangeText(value);
  });
}

function LockHarness({
  onLock,
  onSheets,
}: {
  onLock: (value: AppLockContextValue) => void;
  onSheets: (value: SheetsContextValue) => void;
}) {
  onLock(useAppLock());
  onSheets(useSheets());
  return (
    <>
      <LockOverlay />
      <SetPinSheet />
    </>
  );
}

async function renderLock() {
  let lock!: AppLockContextValue;
  let sheets!: SheetsContextValue;
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ThemeProvider preference="light">
        <ToastProvider>
          <SheetRegistryProvider>
            <SheetsProvider>
              <AppLockProvider>
                <LockHarness onLock={value => (lock = value)} onSheets={value => (sheets = value)} />
              </AppLockProvider>
            </SheetsProvider>
          </SheetRegistryProvider>
        </ToastProvider>
      </ThemeProvider>,
    );
  });
  await flush();
  return { renderer, lock: () => lock, sheets: () => sheets };
}

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

describe('readLockSettings', () => {
  it('enables the lock whenever a PIN entry exists, even if the keychain cannot be read', async () => {
    mockKeychain.readError = new Error('keystore unavailable');
    const settings = await readLockSettings();
    expect(settings).toEqual({ enabled: true, biometrics: false });
    expect(mockKeychain.hasGenericPassword).toHaveBeenCalledWith({ service: PIN_SERVICE });
    expect(mockKeychain.getGenericPassword).not.toHaveBeenCalled();
  });

  it('reports biometrics when a biometric entry exists', async () => {
    mockKeychain.biometricEntry = true;
    expect(await readLockSettings()).toEqual({ enabled: true, biometrics: true });
  });

  it('is disabled when no PIN was ever saved', async () => {
    mockKeychain.storedPin = null;
    expect(await readLockSettings()).toEqual({ enabled: false, biometrics: false });
  });
});

describe('AppLockProvider.unlockWithPin', () => {
  it('unlocks on a match and reports wrong or unreadable otherwise without throwing', async () => {
    const harness = await renderLock();
    expect(harness.lock().locked).toBe(true);
    await ReactTestRenderer.act(async () => {
      expect(await harness.lock().unlockWithPin('0000')).toBe('wrong');
    });
    expect(harness.lock().locked).toBe(true);
    mockKeychain.readError = new Error('keystore unavailable');
    await ReactTestRenderer.act(async () => {
      expect(await harness.lock().unlockWithPin('2468')).toBe('unreadable');
    });
    expect(harness.lock().locked).toBe(true);
    mockKeychain.readError = null;
    await ReactTestRenderer.act(async () => {
      expect(await harness.lock().unlockWithPin('2468')).toBe('unlocked');
    });
    expect(harness.lock().locked).toBe(false);
    unmount(harness.renderer);
  });
});

describe('LockScreen', () => {
  it('uses the system numeric keyboard with a masked field instead of a custom pad', async () => {
    const harness = await renderLock();
    const field = lockPinInput(harness.renderer);
    expect(field.props.keyboardType).toBe('number-pad');
    expect(field.props.maxLength).toBe(4);
    expect(field.props.secureTextEntry).toBe(true);
    expect(field.props.autoFocus).toBe(true);
    expect(field.props.autoComplete).toBe('off');
    expect(harness.renderer.root.findAll(node => isPressable(node) && node.props.accessibilityLabel === '1')).toHaveLength(0);
    unmount(harness.renderer);
  });

  it('starts locked and unlocks after the saved PIN is typed', async () => {
    const harness = await renderLock();
    expect(harness.lock().locked).toBe(true);
    expect(hasText(harness.renderer, 'Enter your PIN')).toBe(true);
    typePin(harness.renderer, '2468');
    await flush();
    expect(harness.lock().locked).toBe(false);
    expect(hasText(harness.renderer, 'Enter your PIN')).toBe(false);
    expect(Keyboard.dismiss).toHaveBeenCalled();
    unmount(harness.renderer);
  });

  it('clears the field and explains on a wrong PIN, then accepts a fresh attempt instead of freezing', async () => {
    const harness = await renderLock();
    typePin(harness.renderer, '0000');
    await flush();
    expect(hasText(harness.renderer, 'Incorrect PIN. Try again.')).toBe(true);
    expect(lockPinInput(harness.renderer).props.value).toBe('');
    expect(harness.lock().locked).toBe(true);
    await wait(400);
    expect(hasText(harness.renderer, 'Incorrect PIN. Try again.')).toBe(false);
    typePin(harness.renderer, '2468');
    await flush();
    expect(harness.lock().locked).toBe(false);
    unmount(harness.renderer);
  });

  it('ignores extra keystrokes while the PIN is being verified', async () => {
    let release!: () => void;
    const keychainGate = new Promise<void>(resolve => {
      release = resolve;
    });
    const originalRead = mockKeychain.getGenericPassword.getMockImplementation()!;
    mockKeychain.getGenericPassword.mockImplementation(async (options: { service: string }) => {
      await keychainGate;
      return originalRead(options);
    });
    const harness = await renderLock();
    typePin(harness.renderer, '2468');
    typePin(harness.renderer, '24680000');
    expect(lockPinInput(harness.renderer).props.value).toBe('2468');
    release();
    await flush();
    expect(harness.lock().locked).toBe(false);
    unmount(harness.renderer);
  });

  it('reports an unreadable saved PIN rather than calling the PIN wrong', async () => {
    mockKeychain.readError = new Error('AEADBadTagException');
    const harness = await renderLock();
    typePin(harness.renderer, '2468');
    await flush();
    expect(hasText(harness.renderer, "Couldn't read your saved PIN. Reset the app lock below.")).toBe(true);
    expect(hasText(harness.renderer, 'Incorrect PIN. Try again.')).toBe(false);
    expect(lockPinInput(harness.renderer).props.value).toBe('');
    expect(harness.lock().locked).toBe(true);
    unmount(harness.renderer);
  });

  it('does not raise the keyboard while the biometric prompt opens automatically', async () => {
    mockKeychain.biometricEntry = true;
    mockKeychain.getSupportedBiometryType.mockResolvedValue('Biometrics');
    const readEntry = mockKeychain.getGenericPassword.getMockImplementation()!;
    mockKeychain.getGenericPassword.mockImplementation(async (options: { service: string }) =>
      options.service === BIOMETRIC_SERVICE ? false : readEntry(options),
    );
    const harness = await renderLock();
    await flush();
    expect(hasText(harness.renderer, 'Use biometrics')).toBe(true);
    expect(lockPinInput(harness.renderer).props.autoFocus).toBe(false);
    unmount(harness.renderer);
  });

  it('resets the lock after the account password is verified and asks for a new PIN', async () => {
    mockKeychain.biometricEntry = true;
    mockAuth.reauthenticate.mockResolvedValue({});
    const harness = await renderLock();
    pressText(harness.renderer, 'Forgot PIN? Sign in again');
    changeText(harness.renderer, 'hunter22', 'Password');
    await ReactTestRenderer.act(async () => {
      pressText(harness.renderer, 'Reset app lock');
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    await flush();
    expect(mockAuth.reauthenticate).toHaveBeenCalledWith('hunter22');
    expect(mockKeychain.resetGenericPassword).toHaveBeenCalledWith({ service: PIN_SERVICE });
    expect(mockKeychain.resetGenericPassword).toHaveBeenCalledWith({ service: BIOMETRIC_SERVICE });
    expect(harness.lock().locked).toBe(false);
    expect(harness.lock().settings.enabled).toBe(false);
    expect(mockSheet.present).toHaveBeenCalled();
    expect(harness.sheets().pinSetup).not.toBeNull();
    await ReactTestRenderer.act(async () => {
      harness.sheets().pinSetup?.onComplete('1357');
    });
    await flush();
    expect(mockKeychain.storedPin).toBe('1357');
    expect(mockKeychain.biometricEntry).toBe(true);
    expect(harness.lock().settings).toEqual({ enabled: true, biometrics: true });
    unmount(harness.renderer);
  });

  it('stays locked and explains when the account password is wrong', async () => {
    mockAuth.reauthenticate.mockRejectedValue({ code: 'auth/wrong-password', message: 'wrong' });
    const harness = await renderLock();
    pressText(harness.renderer, 'Forgot PIN? Sign in again');
    changeText(harness.renderer, 'nope', 'Password');
    await ReactTestRenderer.act(async () => {
      pressText(harness.renderer, 'Reset app lock');
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    expect(harness.lock().locked).toBe(true);
    expect(hasText(harness.renderer, 'Incorrect password. Please try again.')).toBe(true);
    expect(mockKeychain.resetGenericPassword).not.toHaveBeenCalled();
    expect(mockSheet.present).not.toHaveBeenCalled();
    unmount(harness.renderer);
  });
});

async function renderSetPin() {
  let sheets!: SheetsContextValue;
  const onComplete = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ThemeProvider preference="light">
        <SheetRegistryProvider>
          <SheetsProvider>
            <SetPinSheet />
            <Probe onSheets={value => (sheets = value)} />
          </SheetsProvider>
        </SheetRegistryProvider>
      </ThemeProvider>,
    );
  });
  await ReactTestRenderer.act(async () => {
    sheets.openSetPin(onComplete);
  });
  await flush();
  return { renderer, onComplete };
}

function Probe({ onSheets }: { onSheets: (value: SheetsContextValue) => void }) {
  onSheets(useSheets());
  return null;
}

describe('SetPinSheet', () => {
  it('uses the system numeric keyboard with a masked field instead of a custom pad', async () => {
    const { renderer, onComplete } = await renderSetPin();
    const field = input(renderer);
    expect(field.props.keyboardType).toBe('number-pad');
    expect(field.props.maxLength).toBe(4);
    expect(field.props.secureTextEntry).toBe(true);
    expect(field.props.autoFocus).toBe(true);
    expect(field.props.autoComplete).toBe('off');
    expect(renderer.root.findAll(node => isPressable(node) && node.props.accessibilityLabel === '1')).toHaveLength(0);
    expect(hasText(renderer, 'Set a PIN')).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('asks to confirm and completes once the same PIN is entered twice', async () => {
    const { renderer, onComplete } = await renderSetPin();
    changeText(renderer, '1234');
    expect(hasText(renderer, 'Confirm your PIN')).toBe(true);
    expect(input(renderer).props.value).toBe('');
    expect(onComplete).not.toHaveBeenCalled();
    changeText(renderer, '1234');
    expect(onComplete).toHaveBeenCalledWith('1234');
    expect(mockSheet.dismiss).toHaveBeenCalled();
    unmount(renderer);
  });

  it('rejects a mismatching confirmation and lets the user retry', async () => {
    const { renderer, onComplete } = await renderSetPin();
    changeText(renderer, '1234');
    changeText(renderer, '9999');
    expect(onComplete).not.toHaveBeenCalled();
    expect(hasText(renderer, 'PINs did not match. Try again.')).toBe(true);
    await wait(450);
    expect(input(renderer).props.value).toBe('');
    expect(hasText(renderer, 'PINs did not match. Try again.')).toBe(false);
    changeText(renderer, '1234');
    expect(onComplete).toHaveBeenCalledWith('1234');
    unmount(renderer);
  });

  it('keeps only digits and never more than four', async () => {
    const { renderer, onComplete } = await renderSetPin();
    changeText(renderer, '1a2b3');
    expect(input(renderer).props.value).toBe('123');
    expect(onComplete).not.toHaveBeenCalled();
    unmount(renderer);
  });
});
