import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { BackHandler, Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ConfirmProvider, useConfirm } from '@/components/ui/ConfirmSheet';
import { Sheet } from '@/components/ui/Sheet';
import { SheetRegistryProvider, useSheetRegistry } from '@/components/ui/SheetRegistry';

interface ModalMethods {
  present: jest.Mock;
  dismiss: jest.Mock;
}

const modals: Record<string, ModalMethods> = {};
const modalProps: Record<string, Record<string, unknown>> = {};

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactLib = require('react');
  const { View: NativeView, TextInput: NativeTextInput } = require('react-native');
  const { createElement, forwardRef, useImperativeHandle } = ReactLib;
  return {
    BottomSheetModalProvider: ({ children }: { children: React.ReactNode }) => children,
    BottomSheetModal: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      const name = props.name as string;
      modals[name] ??= { present: jest.fn(), dismiss: jest.fn() };
      modalProps[name] = props;
      useImperativeHandle(ref, () => modals[name], [name]);
      return createElement(NativeView, null, props.children);
    }),
    BottomSheetScrollView: ({ contentContainerStyle, children }: Record<string, unknown>) =>
      createElement(NativeView, { style: contentContainerStyle }, children),
    BottomSheetView: ({ style, children }: Record<string, unknown>) =>
      createElement(NativeView, { style }, children),
    BottomSheetTextInput: NativeTextInput,
    useBottomSheetModal: () => ({ dismiss: jest.fn() }),
  };
});

let registry!: ReturnType<typeof useSheetRegistry>;
let backPress!: () => boolean;

function Probe() {
  registry = useSheetRegistry();
  return null;
}

function Sheets({ withUpper }: { withUpper: boolean }) {
  return (
    <>
      <Probe />
      <Sheet name="lower" title="Lower">
        <Text>Lower body</Text>
      </Sheet>
      {withUpper ? (
        <Sheet name="upper">
          <Text>Upper body</Text>
        </Sheet>
      ) : null}
    </>
  );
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

function finishDismiss(name: string) {
  ReactTestRenderer.act(() => {
    (modalProps[name].onDismiss as () => void)();
  });
}

function isPressable(node: ReactTestRenderer.ReactTestInstance) {
  const type = node.type as { displayName?: string; name?: string };
  if (typeof type === 'string') {
    return false;
  }
  return (type.displayName ?? type.name) === 'Pressable';
}

function press(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  const node = renderer.root.findAll(node => isPressable(node) && node.props.accessibilityLabel === label)[0];
  if (!node) {
    throw new Error(`No button "${label}"`);
  }
  ReactTestRenderer.act(() => {
    node.props.onPress();
  });
}

beforeEach(() => {
  for (const key of Object.keys(modals)) {
    delete modals[key];
  }
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_type, handler) => {
    backPress = handler as () => boolean;
    return { remove: jest.fn() } as unknown as ReturnType<typeof BackHandler.addEventListener>;
  }) as typeof BackHandler.addEventListener);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SheetRegistry back press', () => {
  it('hands the back press to the navigator when no sheet is open', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <Sheets withUpper />
      </SheetRegistryProvider>,
    );
    expect(backPress()).toBe(false);
    expect(modals.lower.dismiss).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('closes only the topmost sheet and follows the stack as sheets are dismissed', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <Sheets withUpper />
      </SheetRegistryProvider>,
    );
    expect(registry.present('lower')).toBe(true);
    expect(registry.present('upper')).toBe(true);
    expect(modals.lower.present).toHaveBeenCalledTimes(1);
    expect(modals.upper.present).toHaveBeenCalledTimes(1);

    expect(backPress()).toBe(true);
    expect(modals.upper.dismiss).toHaveBeenCalledTimes(1);
    expect(modals.lower.dismiss).not.toHaveBeenCalled();

    finishDismiss('upper');
    expect(backPress()).toBe(true);
    expect(modals.lower.dismiss).toHaveBeenCalledTimes(1);
    finishDismiss('lower');
    expect(backPress()).toBe(false);
    unmount(renderer);
  });

  it('forgets a sheet closed through its own header cross', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <Sheets withUpper={false} />
      </SheetRegistryProvider>,
    );
    registry.present('lower');
    press(renderer, 'Close');
    expect(modals.lower.dismiss).toHaveBeenCalledTimes(1);
    expect(backPress()).toBe(false);
    unmount(renderer);
  });

  it('keeps a sheet presented twice from being listed twice', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <Sheets withUpper />
      </SheetRegistryProvider>,
    );
    registry.present('upper');
    registry.present('lower');
    registry.present('upper');
    expect(backPress()).toBe(true);
    expect(modals.upper.dismiss).toHaveBeenCalledTimes(1);
    finishDismiss('upper');
    expect(backPress()).toBe(true);
    expect(modals.lower.dismiss).toHaveBeenCalledTimes(1);
    unmount(renderer);
  });

  it('drops a sheet that unmounts while it is open', () => {
    const renderer = render(
      <SheetRegistryProvider>
        <Sheets withUpper />
      </SheetRegistryProvider>,
    );
    registry.present('upper');
    ReactTestRenderer.act(() => {
      renderer.update(
        <ThemeProvider preference="light">
          <SheetRegistryProvider>
            <Sheets withUpper={false} />
          </SheetRegistryProvider>
        </ThemeProvider>,
      );
    });
    expect(backPress()).toBe(false);
    expect(registry.present('upper')).toBe(false);
    unmount(renderer);
  });

  it('closes the confirm dialog before the sheet it was opened from and resolves it as cancelled', async () => {
    let dialogs!: ReturnType<typeof useConfirm>;
    function DialogProbe() {
      dialogs = useConfirm();
      return null;
    }
    const renderer = render(
      <SheetRegistryProvider>
        <ConfirmProvider>
          <DialogProbe />
          <Sheets withUpper={false} />
        </ConfirmProvider>
      </SheetRegistryProvider>,
    );
    registry.present('lower');
    let answer: boolean | undefined;
    ReactTestRenderer.act(() => {
      void dialogs.confirm({ title: 'Delete this entry?' }).then(value => {
        answer = value;
      });
    });
    expect(modals.confirm.present).toHaveBeenCalledTimes(1);

    expect(backPress()).toBe(true);
    expect(modals.confirm.dismiss).toHaveBeenCalledTimes(1);
    expect(modals.lower.dismiss).not.toHaveBeenCalled();
    finishDismiss('confirm');
    await ReactTestRenderer.act(async () => {
      await Promise.resolve();
    });
    expect(answer).toBe(false);
    expect(backPress()).toBe(true);
    expect(modals.lower.dismiss).toHaveBeenCalledTimes(1);
    unmount(renderer);
  });
});
