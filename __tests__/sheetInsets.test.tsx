import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Keyboard, Text, View } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ConfirmProvider, useConfirm } from '@/components/ui/ConfirmSheet';
import { Sheet } from '@/components/ui/Sheet';
import { SheetRegistryProvider } from '@/components/ui/SheetRegistry';
import {
  SHEET_BOTTOM_PADDING,
  SHEET_KEYBOARD_INPUT_MODE,
  sheetBottomPadding,
  sheetKeyboardInputMode,
} from '@/components/ui/sheetInsets';

const mockInsets = { top: 48, right: 0, bottom: 48, left: 0 };
const mockKeyboardListeners: Record<string, () => void> = {};
let mockLastModalProps: Record<string, unknown> = {};
let mockDismiss: jest.Mock = jest.fn();
let mockRefDismiss: jest.Mock = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => mockInsets,
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactLib = require('react');
  const { View: NativeView, TextInput } = require('react-native');
  const { createElement, forwardRef, useImperativeHandle } = ReactLib;
  return {
    BottomSheetModalProvider: ({ children }: { children: React.ReactNode }) => children,
    BottomSheetModal: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      mockLastModalProps = props;
      useImperativeHandle(ref, () => ({ present: jest.fn(), dismiss: mockRefDismiss }), []);
      return createElement(NativeView, { testID: 'sheet-modal' }, props.children);
    }),
    BottomSheetScrollView: ({ contentContainerStyle, children }: Record<string, unknown>) =>
      createElement(NativeView, { testID: 'sheet-scroll', style: contentContainerStyle }, children),
    BottomSheetView: ({ style, children }: Record<string, unknown>) =>
      createElement(NativeView, { testID: 'sheet-view', style }, children),
    BottomSheetTextInput: TextInput,
    useBottomSheetModal: () => ({ dismiss: mockDismiss }),
  };
});

function render(ui: React.ReactElement) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<ThemeProvider preference="light">{ui}</ThemeProvider>);
  });
  return renderer;
}

beforeEach(() => {
  for (const key of Object.keys(mockKeyboardListeners)) {
    delete mockKeyboardListeners[key];
  }
  mockDismiss = jest.fn();
  mockRefDismiss = jest.fn();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((type, listener) => {
    mockKeyboardListeners[type] = listener as () => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof Keyboard.addListener>;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function hosts(children: React.ReactElement) {
  return <SheetRegistryProvider>{children}</SheetRegistryProvider>;
}

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

function emitKeyboard(type: string) {
  ReactTestRenderer.act(() => {
    mockKeyboardListeners[type]?.();
  });
}

function closeButton(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAll(node => {
    const type = node.type as { displayName?: string; name?: string };
    if (typeof type === 'string') {
      return false;
    }
    return (type.displayName ?? type.name) === 'Pressable' && node.props.accessibilityLabel === 'Close';
  })[0];
}

describe('sheetBottomPadding', () => {
  it('adds the navigation bar inset below the base padding', () => {
    expect(sheetBottomPadding(48, false)).toBe(SHEET_BOTTOM_PADDING + 48);
    expect(sheetBottomPadding(0, false)).toBe(SHEET_BOTTOM_PADDING);
  });

  it('drops the navigation bar inset while the keyboard covers it', () => {
    expect(sheetBottomPadding(48, true)).toBe(SHEET_BOTTOM_PADDING);
  });
});

describe('sheetKeyboardInputMode', () => {
  it('lets the resized window handle the keyboard below Android 15', () => {
    expect(sheetKeyboardInputMode('android', 24)).toBe('adjustResize');
    expect(sheetKeyboardInputMode('android', 34)).toBe('adjustResize');
  });

  it('lets the sheet handle the keyboard from Android 15, where edge-to-edge stops the window resizing', () => {
    expect(sheetKeyboardInputMode('android', 35)).toBe('adjustPan');
    expect(sheetKeyboardInputMode('android', 36)).toBe('adjustPan');
  });

  it('never selects adjustPan outside Android', () => {
    expect(sheetKeyboardInputMode('ios', 35)).toBe('adjustResize');
  });
});

describe('Sheet under edge-to-edge', () => {
  it('keeps the sheet below the status bar and its content above the navigation bar', () => {
    const renderer = render(
      hosts(
        <Sheet name="test" title="Title">
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    expect(mockLastModalProps.topInset).toBe(mockInsets.top);
    expect(mockLastModalProps.keyboardBehavior).toBe('interactive');
    expect(mockLastModalProps.android_keyboardInputMode).toBe(SHEET_KEYBOARD_INPUT_MODE);
    const scroll = renderer.root.findByProps({ testID: 'sheet-scroll' });
    expect(scroll.props.style.paddingBottom).toBe(mockInsets.bottom + SHEET_BOTTOM_PADDING);
    unmount(renderer);
  });

  it('uses the same insets for non-scrolling sheets', () => {
    const renderer = render(
      hosts(
        <Sheet name="test" scroll={false}>
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    const content = renderer.root.findByProps({ testID: 'sheet-view' });
    expect(content.props.style.paddingBottom).toBe(mockInsets.bottom + SHEET_BOTTOM_PADDING);
    unmount(renderer);
  });

  it('keeps the header inside the measured container so dynamic sizing counts it', () => {
    const renderer = render(
      hosts(
        <Sheet name="test" title="Title">
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    const scroll = renderer.root.findByProps({ testID: 'sheet-scroll' });
    const texts = scroll.findAll(node => node.type === Text).map(node => String(node.props.children));
    expect(texts).toEqual(['Title', 'Body']);
    expect(closeButton(renderer)).toBeTruthy();
    expect(scroll.props.style.paddingTop).toBe(22);
    const modal = renderer.root.findByProps({ testID: 'sheet-modal' });
    expect(modal.findAll(node => node.type === Text && node.props.children === 'Title')).toHaveLength(1);
    unmount(renderer);
  });

  it('keeps the header inside the measured container for non-scrolling sheets', () => {
    const renderer = render(
      hosts(
        <Sheet name="test" title="Title" scroll={false}>
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    const view = renderer.root.findByProps({ testID: 'sheet-view' });
    const texts = view.findAll(node => node.type === Text).map(node => String(node.props.children));
    expect(texts).toEqual(['Title', 'Body']);
    expect(closeButton(renderer)).toBeTruthy();
    unmount(renderer);
  });

  it('renders no header when there is nothing to show and still pads the top', () => {
    const renderer = render(
      hosts(
        <Sheet name="test" dismissible={false}>
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    const scroll = renderer.root.findByProps({ testID: 'sheet-scroll' });
    const texts = scroll.findAll(node => node.type === Text).map(node => String(node.props.children));
    expect(texts).toEqual(['Body']);
    expect(closeButton(renderer)).toBeUndefined();
    expect(scroll.props.style.paddingTop).toBe(22);
    unmount(renderer);
  });

  it('closes through the header cross instead of a cancel label', () => {
    const renderer = render(
      hosts(
        <Sheet name="test" title="Title">
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    ReactTestRenderer.act(() => {
      closeButton(renderer)?.props.onPress();
    });
    expect(mockRefDismiss).toHaveBeenCalledTimes(1);
    expect(mockDismiss).not.toHaveBeenCalled();
    expect(renderer.root.findAll(node => node.type === Text && node.props.children === 'Cancel')).toHaveLength(0);
    unmount(renderer);
  });

  it('removes the navigation bar padding while the keyboard is shown and restores it afterwards', () => {
    const renderer = render(
      hosts(
        <Sheet name="test">
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    const padding = () =>
      renderer.root.findByProps({ testID: 'sheet-scroll' }).props.style.paddingBottom;
    expect(padding()).toBe(mockInsets.bottom + SHEET_BOTTOM_PADDING);
    emitKeyboard('keyboardDidShow');
    expect(padding()).toBe(SHEET_BOTTOM_PADDING);
    emitKeyboard('keyboardDidHide');
    expect(padding()).toBe(mockInsets.bottom + SHEET_BOTTOM_PADDING);
    unmount(renderer);
  });
});

describe('Sheet stacking and gestures', () => {
  it('stacks a sheet on top of the one below instead of swapping them out', () => {
    const renderer = render(
      hosts(
        <Sheet name="test">
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    expect(mockLastModalProps.stackBehavior).toBe('push');
    unmount(renderer);
  });

  it('only starts the sheet drag from vertical movement so horizontal rows keep their swipes', () => {
    const renderer = render(
      hosts(
        <Sheet name="test">
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    expect(mockLastModalProps.activeOffsetY).toEqual([-10, 10]);
    expect(mockLastModalProps.failOffsetX).toEqual([-10, 10]);
    expect(mockLastModalProps.activeOffsetX).toBeUndefined();
    expect(mockLastModalProps.failOffsetY).toBeUndefined();
    unmount(renderer);
  });

  it('follows the keyboard by default and lets input-free sheets opt out', () => {
    const renderer = render(
      hosts(
        <Sheet name="test" keyboardBehavior="extend">
          <Text>Body</Text>
        </Sheet>,
      ),
    );
    expect(mockLastModalProps.keyboardBehavior).toBe('extend');
    unmount(renderer);
  });
});

describe('ConfirmSheet under edge-to-edge', () => {
  it('pads the confirm actions above the navigation bar', async () => {
    let dialogs!: ReturnType<typeof useConfirm>;
    function Probe() {
      dialogs = useConfirm();
      return null;
    }
    const renderer = render(
      hosts(
        <ConfirmProvider>
          <Probe />
        </ConfirmProvider>,
      ),
    );
    await ReactTestRenderer.act(async () => {
      void dialogs.confirm({ title: 'Delete this entry?' });
    });
    expect(mockLastModalProps.topInset).toBe(mockInsets.top);
    expect(mockLastModalProps.keyboardBehavior).toBe('interactive');
    expect(mockLastModalProps.stackBehavior).toBe('push');
    const content = renderer.root.findAll(
      node => node.type === View && node.props.style?.paddingTop === 26,
    );
    expect(content).toHaveLength(1);
    expect(content[0].props.style.paddingBottom).toBe(mockInsets.bottom + SHEET_BOTTOM_PADDING);
    unmount(renderer);
  });
});
