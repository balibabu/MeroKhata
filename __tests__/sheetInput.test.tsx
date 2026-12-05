import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TextInput, View } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ConfirmProvider, useConfirm } from '@/components/ui/ConfirmSheet';
import { Input } from '@/components/ui/Input';
import { Sheet } from '@/components/ui/Sheet';
import { SheetRegistryProvider } from '@/components/ui/SheetRegistry';
import { ToastProvider } from '@/components/ui/Toast';
import { CreateWorkspaceSheet } from '@/features/workspace/CreateWorkspaceSheet';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactLib = require('react');
  const { View: NativeView, TextInput: NativeTextInput } = require('react-native');
  const { createElement, forwardRef, useImperativeHandle } = ReactLib;
  const BottomSheetTextInput = forwardRef((props: Record<string, unknown>, ref: unknown) =>
    createElement(NativeTextInput, { ...props, ref }),
  );
  BottomSheetTextInput.displayName = 'BottomSheetTextInput';
  return {
    BottomSheetModalProvider: ({ children }: { children: React.ReactNode }) => children,
    BottomSheetModal: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      useImperativeHandle(ref, () => ({ present: jest.fn(), dismiss: jest.fn() }), []);
      return createElement(NativeView, null, props.children);
    }),
    BottomSheetScrollView: ({ contentContainerStyle, children }: Record<string, unknown>) =>
      createElement(NativeView, { style: contentContainerStyle }, children),
    BottomSheetView: ({ style, children }: Record<string, unknown>) =>
      createElement(NativeView, { style }, children),
    BottomSheetTextInput,
    useBottomSheetModal: () => ({ dismiss: jest.fn() }),
  };
});

jest.mock('@/state/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, profile: null }),
}));
jest.mock('@/state/WorkspacesProvider', () => ({
  useWorkspaces: () => ({ selectWorkspace: jest.fn() }),
}));
jest.mock('@/navigation/refs', () => ({ goToDashboard: jest.fn() }));
jest.mock('@/services/firestore/workspaces', () => ({
  createWorkspace: jest.fn(),
}));

function isSheetInput(node: ReactTestRenderer.ReactTestInstance) {
  const parent = node.parent?.type as { displayName?: string } | undefined;
  return typeof parent === 'object' && parent !== null && parent.displayName === 'BottomSheetTextInput';
}

function textInputs(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAll(node => node.type === TextInput);
}

function render(ui: React.ReactElement) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<ThemeProvider preference="light">{ui}</ThemeProvider>);
  });
  return renderer;
}

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

describe('Input inside a sheet', () => {
  it('is a BottomSheetTextInput so gorhom lifts the sheet above the keyboard', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <Sheet name="test" title="Title">
          <Input placeholder="Plain" />
          <Input placeholder="Explicit" sheet />
        </Sheet>
      </SheetRegistryProvider>,
    );
    const fields = textInputs(renderer);
    expect(fields).toHaveLength(2);
    expect(fields.every(isSheetInput)).toBe(true);
    unmount(renderer);
  });

  it('is a BottomSheetTextInput in non-scrolling sheets too', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <Sheet name="test" title="Title" scroll={false}>
          <Input placeholder="Name" />
        </Sheet>
      </SheetRegistryProvider>,
    );
    expect(textInputs(renderer).every(isSheetInput)).toBe(true);
    unmount(renderer);
  });

  it('stays a plain TextInput outside a sheet', () => {
    const renderer = render(
      <View>
        <Input placeholder="Email" />
      </View>,
    );
    const fields = textInputs(renderer);
    expect(fields).toHaveLength(1);
    expect(fields[0].type).toBe(TextInput);
    unmount(renderer);
  });

  it('keeps every field of the create-workspace form a sheet input', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <ToastProvider>
          <CreateWorkspaceSheet />
        </ToastProvider>
      </SheetRegistryProvider>,
    );
    const fields = textInputs(renderer);
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.every(isSheetInput)).toBe(true);
    unmount(renderer);
  });
});

function SecretPrompt() {
  const { promptSecret } = useConfirm();
  return (
    <>
      <Input placeholder="Outside" />
      <Text
        onPress={() => void promptSecret({ title: 'Delete?', confirmLabel: 'Delete', danger: true })}
      >
        Ask
      </Text>
    </>
  );
}

describe('Input inside the confirm sheet', () => {
  it('is a BottomSheetTextInput once the password prompt opens', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider preference="light">
          <SheetRegistryProvider>
            <ConfirmProvider>
              <SecretPrompt />
            </ConfirmProvider>
          </SheetRegistryProvider>
        </ThemeProvider>,
      );
    });
    const [ask] = renderer.root.findAll(node => node.type === Text && node.props.children === 'Ask');
    await ReactTestRenderer.act(async () => {
      ask.props.onPress();
    });
    const field = renderer.root.find(node => node.type === TextInput && node.props.placeholder === 'Password');
    expect(isSheetInput(field)).toBe(true);
    const outside = renderer.root.find(node => node.type === TextInput && node.props.placeholder === 'Outside');
    expect(isSheetInput(outside)).toBe(false);
    unmount(renderer);
  });
});
