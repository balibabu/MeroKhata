import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Linking, Text, TextInput } from 'react-native';
import { ConfirmProvider } from '@/components/ui/ConfirmSheet';
import { SheetRegistryProvider } from '@/components/ui/SheetRegistry';
import { ToastProvider } from '@/components/ui/Toast';
import { AiKeySheet } from '@/features/settings/AiKeySheet';
import { SHEET_NAMES, SheetsProvider, useSheets, type SheetsContextValue } from '@/features/shell/SheetsContext';
import { AiError } from '@/services/ai/gemini';
import type { AiCredential } from '@/services/ai/credential';
import { AiSettingsProvider, useAiSettings, type AiSettingsContextValue } from '@/state/AiSettingsProvider';
import { ThemeProvider } from '@/theme/ThemeContext';

const mockCredential = {
  stored: null as AiCredential | null,
  saveAiCredential: jest.fn(),
};

jest.mock('@/services/ai/credential', () => ({
  readAiCredential: async () => mockCredential.stored,
  saveAiCredential: (credential: AiCredential) => mockCredential.saveAiCredential(credential),
  clearAiCredential: async () => {
    mockCredential.stored = null;
  },
}));

const mockGemini = { resolveModels: jest.fn(), generate: jest.fn(), listModels: jest.fn() };

jest.mock('@/services/ai/gemini', () => ({
  ...jest.requireActual('@/services/ai/gemini'),
  createGeminiClient: () => ({ generate: mockGemini.generate, listModels: mockGemini.listModels }),
}));

jest.mock('@/services/ai/models', () => ({
  ...jest.requireActual('@/services/ai/models'),
  resolveModels: (...args: unknown[]) => mockGemini.resolveModels(...args),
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

let settings!: AiSettingsContextValue;
let sheets!: SheetsContextValue;

function Probe() {
  settings = useAiSettings();
  sheets = useSheets();
  return null;
}

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function flatten(children: unknown): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(flatten).join('');
  }
  return '';
}

function render() {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <ThemeProvider preference="light">
        <SheetRegistryProvider>
          <AiSettingsProvider>
            <SheetsProvider>
              <ToastProvider>
                <ConfirmProvider>
                  <Probe />
                  <AiKeySheet />
                </ConfirmProvider>
              </ToastProvider>
            </SheetsProvider>
          </AiSettingsProvider>
        </SheetRegistryProvider>
      </ThemeProvider>,
    );
  });
  return renderer;
}

type Node = ReactTestRenderer.ReactTestInstance;

function texts(node: Node): string[] {
  return node.findAll(instance => instance.type === Text).map(instance => flatten(instance.props.children).trim());
}

function inputs(node: Node) {
  return node.findAll(instance => instance.type === TextInput);
}

async function press(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  const node = renderer.root.findAll(instance => instance.props.accessibilityRole === 'button').find(instance => texts(instance).includes(label));
  if (!node) {
    throw new Error(`No button labelled ${label}`);
  }
  await ReactTestRenderer.act(async () => {
    node.props.onPress();
  });
  await flush();
}

beforeEach(() => {
  mockCredential.stored = null;
  mockCredential.saveAiCredential.mockReset().mockImplementation(async (credential: AiCredential) => {
    mockCredential.stored = credential;
  });
  mockGemini.resolveModels.mockReset().mockResolvedValue(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
  mockSheet.dismiss.mockReset();
});

describe('AiKeySheet', () => {
  it('verifies the key, stores the model order and confirms with a toast', async () => {
    const renderer = render();
    await flush();
    expect(texts(renderer.root)).toContain('Connect Gemini');
    expect(texts(renderer.root)).toContain('Get a free key at aistudio.google.com');
    const [keyInput, modelInput] = inputs(renderer.root);
    expect(keyInput.props.secureTextEntry).toBe(true);
    await ReactTestRenderer.act(async () => {
      keyInput.props.onChangeText('  AIza-test  ');
    });
    await press(renderer, 'Verify and turn on');
    expect(mockGemini.resolveModels).toHaveBeenCalledWith(expect.anything(), 'AIza-test', null);
    expect(mockCredential.saveAiCredential).toHaveBeenCalledWith({ key: 'AIza-test', models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] });
    expect(mockSheet.dismiss).toHaveBeenCalledWith(SHEET_NAMES.aiKey);
    expect(settings.enabled).toBe(true);
    expect(texts(renderer.root)).toContain('Ask AI is on · gemini-3.5-flash-lite');
    expect(modelInput.props.placeholder).toBe('Picked automatically');
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('keeps the sheet open with the reason when the key is rejected', async () => {
    mockGemini.resolveModels.mockRejectedValue(new AiError('invalid_key', 'That Gemini API key is not valid. Paste it again or create a new one.'));
    const renderer = render();
    await flush();
    await ReactTestRenderer.act(async () => {
      inputs(renderer.root)[0].props.onChangeText('AIza-wrong');
    });
    await press(renderer, 'Verify and turn on');
    expect(texts(renderer.root)).toContain('That Gemini API key is not valid. Paste it again or create a new one.');
    expect(mockCredential.saveAiCredential).not.toHaveBeenCalled();
    expect(mockSheet.dismiss).not.toHaveBeenCalled();
    expect(settings.enabled).toBe(false);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('asks for the key first and lets a preferred model win', async () => {
    const renderer = render();
    await flush();
    await press(renderer, 'Verify and turn on');
    expect(texts(renderer.root)).toContain('Paste your Gemini API key.');
    expect(mockGemini.resolveModels).not.toHaveBeenCalled();

    await ReactTestRenderer.act(async () => {
      inputs(renderer.root)[0].props.onChangeText('AIza-test');
      inputs(renderer.root)[1].props.onChangeText('gemini-3.8-flash');
    });
    mockGemini.resolveModels.mockResolvedValue(['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
    await press(renderer, 'Verify and turn on');
    expect(mockGemini.resolveModels).toHaveBeenCalledWith(expect.anything(), 'AIza-test', 'gemini-3.8-flash');
    expect(mockCredential.saveAiCredential).toHaveBeenCalledWith({ key: 'AIza-test', models: ['gemini-3.8-flash', 'gemini-3.5-flash-lite'] });
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('opens the AI Studio key page from the link', async () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const renderer = render();
    await flush();
    const link = renderer.root.find(instance => instance.props.accessibilityRole === 'link');
    await ReactTestRenderer.act(async () => {
      link.props.onPress();
    });
    expect(spy).toHaveBeenCalledWith('https://aistudio.google.com/app/apikey');
    spy.mockRestore();
    ReactTestRenderer.act(() => renderer.unmount());
  });
});

describe('SheetsProvider.openAiKey', () => {
  it('presents the registered key sheet', async () => {
    const renderer = render();
    await flush();
    ReactTestRenderer.act(() => sheets.openAiKey());
    expect(mockSheet.present).toHaveBeenCalled();
    ReactTestRenderer.act(() => renderer.unmount());
  });
});
