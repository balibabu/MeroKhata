import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { SheetRegistryProvider, useSheetRegistry } from '@/components/ui/SheetRegistry';
import { useEffect, useRef } from 'react';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmSheet';
import { DashboardHeader } from '@/features/dashboard/DashboardHeader';
import { AiSection } from '@/features/settings/AiSection';
import { SHEET_NAMES, SheetsProvider, useSheets } from '@/features/shell/SheetsContext';
import { AiSettingsProvider, describeAiCredential, useAiSettings, type AiSettingsContextValue } from '@/state/AiSettingsProvider';
import type { AiCredential } from '@/services/ai/credential';

const mockCredential = {
  stored: null as AiCredential | null,
  readAiCredential: jest.fn(),
  saveAiCredential: jest.fn(),
  clearAiCredential: jest.fn(),
};

jest.mock('@/services/ai/credential', () => ({
  readAiCredential: () => mockCredential.readAiCredential(),
  saveAiCredential: (credential: AiCredential) => mockCredential.saveAiCredential(credential),
  clearAiCredential: () => mockCredential.clearAiCredential(),
}));

const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

jest.mock('@/state/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'u1', email: 'test@gmail.com', displayName: 'Tester' }, profile: null }),
}));

jest.mock('@/state/WorkspacesProvider', () => ({
  useWorkspaces: () => ({ active: { id: 'ws-1', name: 'home', emoji: '🏡' } }),
}));

const mockSheet = { present: jest.fn(), dismiss: jest.fn() };
const mockKeySheet = { present: jest.fn() };

function FakeKeySheet() {
  const { register } = useSheetRegistry();
  const ref = useRef({ present: mockKeySheet.present, dismiss: mockSheet.dismiss });
  useEffect(() => register(SHEET_NAMES.aiKey, ref as never), [register, ref]);
  return null;
}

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

const sample: AiCredential = { key: 'AIza-test', models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] };

function render(ui: React.ReactElement) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(ui);
  });
  return renderer;
}

function tree(ui: React.ReactElement) {
  return render(
    <ThemeProvider preference="light">
      <SheetRegistryProvider>
        <SheetsProvider>
          <ToastProvider>
            <ConfirmProvider>{ui}</ConfirmProvider>
          </ToastProvider>
        </SheetsProvider>
      </SheetRegistryProvider>
    </ThemeProvider>,
  );
}

function texts(node: ReactTestRenderer.ReactTestInstance): string[] {
  const flatten = (children: unknown): string => {
    if (typeof children === 'string' || typeof children === 'number') {
      return String(children);
    }
    if (Array.isArray(children)) {
      return children.map(flatten).join('');
    }
    return '';
  };
  return node.findAll(instance => instance.type === Text).map(instance => flatten(instance.props.children));
}

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function Harness() {
  const settings = useAiSettings();
  const sheets = useSheets();
  return (
    <>
      <Text testID="state">{`${settings.status}|${settings.enabled}|${describeAiCredential(settings.credential) ?? 'none'}`}</Text>
      <Text testID="sheet">{sheets.state.kind}</Text>
      <FakeKeySheet />
      <AiSection />
    </>
  );
}

function switchNode(renderer: ReactTestRenderer.ReactTestRenderer): ReactTestRenderer.ReactTestInstance {
  return renderer.root.find(
    instance => instance.props.accessibilityLabel === 'Ask AI' && instance.props.accessibilityRole === 'switch',
  );
}

function switchIsOn(renderer: ReactTestRenderer.ReactTestRenderer): boolean {
  return switchNode(renderer).props.accessibilityState.checked;
}

async function pressSwitch(renderer: ReactTestRenderer.ReactTestRenderer) {
  await ReactTestRenderer.act(async () => {
    switchNode(renderer).props.onPress();
  });
  await flush();
}

function buttonWithLabel(renderer: ReactTestRenderer.ReactTestRenderer, label: string): ReactTestRenderer.ReactTestInstance {
  return renderer.root.find(
    instance => instance.props.accessibilityRole === 'button' && texts(instance).includes(label),
  );
}

beforeEach(() => {
  mockCredential.stored = null;
  mockCredential.readAiCredential.mockReset().mockImplementation(async () => mockCredential.stored);
  mockCredential.saveAiCredential.mockReset().mockImplementation(async (credential: AiCredential) => {
    mockCredential.stored = credential;
  });
  mockCredential.clearAiCredential.mockReset().mockImplementation(async () => {
    mockCredential.stored = null;
  });
  mockSheet.present.mockReset();
  mockKeySheet.present.mockReset();
  mockNavigation.navigate.mockReset();
});

describe('AiSettingsProvider', () => {
  it('reads the stored credential once and exposes enable and disable', async () => {
    mockCredential.stored = sample;
    let settings!: AiSettingsContextValue;
    function Probe() {
      settings = useAiSettings();
      return null;
    }
    const renderer = render(
      <AiSettingsProvider>
        <Probe />
      </AiSettingsProvider>,
    );
    expect(settings.status).toBe('loading');
    await flush();
    expect(settings).toMatchObject({ status: 'ready', enabled: true, credential: sample });
    await ReactTestRenderer.act(async () => {
      await settings.disable();
    });
    expect(settings).toMatchObject({ status: 'ready', enabled: false, credential: null });
    expect(mockCredential.clearAiCredential).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => {
      await settings.enable(sample);
    });
    expect(settings.enabled).toBe(true);
    expect(mockCredential.saveAiCredential).toHaveBeenCalledWith(sample);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('treats an unreadable Keystore as off without blocking the app', async () => {
    mockCredential.readAiCredential.mockRejectedValue(new Error('keystore'));
    let settings!: AiSettingsContextValue;
    function Probe() {
      settings = useAiSettings();
      return null;
    }
    const renderer = render(
      <AiSettingsProvider>
        <Probe />
      </AiSettingsProvider>,
    );
    await flush();
    expect(settings).toMatchObject({ status: 'ready', enabled: false, credential: null });
    ReactTestRenderer.act(() => renderer.unmount());
  });
});

describe('AiSection', () => {
  it('is off by default and opens the key sheet when switched on', async () => {
    const renderer = tree(<AiSettingsProvider><Harness /></AiSettingsProvider>);
    await flush();
    expect(texts(renderer.root)).toContain('Ask Gemini about your entries');
    expect(switchIsOn(renderer)).toBe(false);
    await pressSwitch(renderer);
    expect(mockKeySheet.present).toHaveBeenCalledTimes(1);
    expect(switchIsOn(renderer)).toBe(false);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('shows the model and a change entry, and asks before turning off', async () => {
    mockCredential.stored = sample;
    const renderer = tree(<AiSettingsProvider><Harness /></AiSettingsProvider>);
    await flush();
    expect(texts(renderer.root)).toContain('Gemini · gemini-3.5-flash-lite, gemini-3.1-flash-lite');
    await ReactTestRenderer.act(async () => {
      buttonWithLabel(renderer, 'Change key or model').props.onPress();
    });
    expect(mockKeySheet.present).toHaveBeenCalledTimes(1);

    await pressSwitch(renderer);
    expect(texts(renderer.root)).toContain('Turn off Ask AI?');
    expect(mockCredential.clearAiCredential).not.toHaveBeenCalled();
    await ReactTestRenderer.act(async () => {
      buttonWithLabel(renderer, 'Turn off').props.onPress();
    });
    await flush();
    expect(mockCredential.clearAiCredential).toHaveBeenCalledTimes(1);
    expect(switchIsOn(renderer)).toBe(false);
    expect(texts(renderer.root)).toContain('Ask AI turned off');
    ReactTestRenderer.act(() => renderer.unmount());
  });
});

describe('DashboardHeader', () => {
  it('offers the Ask AI button only when AI is on', async () => {
    const off = tree(
      <AiSettingsProvider>
        <DashboardHeader />
      </AiSettingsProvider>,
    );
    await flush();
    expect(off.root.findAll(instance => instance.props.accessibilityLabel === 'Ask AI')).toHaveLength(0);
    ReactTestRenderer.act(() => off.unmount());

    mockCredential.stored = sample;
    const on = tree(
      <AiSettingsProvider>
        <DashboardHeader />
      </AiSettingsProvider>,
    );
    await flush();
    const button = on.root.find(instance => instance.props.accessibilityLabel === 'Ask AI');
    ReactTestRenderer.act(() => button.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Ask');
    ReactTestRenderer.act(() => on.unmount());
  });
});

describe('describeAiCredential', () => {
  it('lists the fallback order', () => {
    expect(describeAiCredential(null)).toBeNull();
    expect(describeAiCredential({ key: 'k', models: ['a', 'b'] })).toBe('a, b');
  });
});
