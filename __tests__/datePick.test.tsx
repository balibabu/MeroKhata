import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Keyboard, Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { SheetRegistryProvider } from '@/components/ui/SheetRegistry';
import { DatePickerSheet } from '@/features/entries/DatePickerSheet';
import { SheetsProvider, useSheets } from '@/features/shell/SheetsContext';
import { monthNames } from '@/lib/dates';

let mockLastModalProps: Record<string, unknown> = {};
let mockPresent: jest.Mock = jest.fn();
let mockDismiss: jest.Mock = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactLib = require('react');
  const { View: NativeView } = require('react-native');
  const { createElement, forwardRef, useImperativeHandle } = ReactLib;
  return {
    BottomSheetModalProvider: ({ children }: { children: React.ReactNode }) => children,
    BottomSheetModal: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      mockLastModalProps = props;
      useImperativeHandle(ref, () => ({ present: mockPresent, dismiss: mockDismiss }), []);
      return createElement(NativeView, { testID: 'sheet-modal' }, props.children);
    }),
    BottomSheetScrollView: ({ contentContainerStyle, children }: Record<string, unknown>) =>
      createElement(NativeView, { testID: 'sheet-scroll', style: contentContainerStyle }, children),
    BottomSheetView: ({ style, children }: Record<string, unknown>) =>
      createElement(NativeView, { testID: 'sheet-view', style }, children),
    useBottomSheetModal: () => ({ dismiss: mockDismiss }),
  };
});

let sheets!: ReturnType<typeof useSheets>;

function Probe() {
  sheets = useSheets();
  return null;
}

function render() {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <ThemeProvider preference="light">
        <SheetRegistryProvider>
          <SheetsProvider>
            <DatePickerSheet />
            <Probe />
          </SheetsProvider>
        </SheetRegistryProvider>
      </ThemeProvider>,
    );
  });
  return renderer;
}

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

function textOf(node: ReactTestRenderer.ReactTestInstance): string {
  const children = node.props.children;
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children
      .map(child => (typeof child === 'string' || typeof child === 'number' ? String(child) : ''))
      .join('');
  }
  return '';
}

function texts(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAll(node => node.type === Text).map(textOf);
}

function isPressable(node: ReactTestRenderer.ReactTestInstance) {
  const type = node.type as { displayName?: string; name?: string };
  if (typeof type === 'string') {
    return false;
  }
  return (type.displayName ?? type.name) === 'Pressable';
}

function button(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  const node = renderer.root.findAll(
    candidate => isPressable(candidate) && candidate.props.accessibilityLabel === label,
  )[0];
  if (!node) {
    throw new Error(`No button "${label}"`);
  }
  return node;
}

function press(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  ReactTestRenderer.act(() => {
    button(renderer, label).props.onPress();
  });
}

beforeEach(() => {
  mockPresent = jest.fn();
  mockDismiss = jest.fn();
  jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('picking a date from a sheet', () => {
  it('hides the keyboard and presents the picker on top of the sheet that asked', () => {
    const renderer = render();
    const onPick = jest.fn();
    ReactTestRenderer.act(() => {
      sheets.pickDate(new Date(2026, 10, 15), onPick);
    });
    expect(Keyboard.dismiss).toHaveBeenCalledTimes(1);
    expect(mockPresent).toHaveBeenCalledTimes(1);
    expect(mockLastModalProps.name).toBe('datePicker');
    expect(mockLastModalProps.stackBehavior).toBe('push');
    expect(mockLastModalProps.keyboardBehavior).toBe('extend');
    expect(texts(renderer)).toContain(`${monthNames[10]} 2026`);
    unmount(renderer);
  });

  it('hands back the chosen day and closes only the picker', () => {
    const renderer = render();
    const onPick = jest.fn();
    ReactTestRenderer.act(() => {
      sheets.pickDate(new Date(2026, 10, 15), onPick);
    });
    mockDismiss.mockClear();
    const chosen = new Date(2026, 10, 20);
    press(renderer, chosen.toDateString());
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0]).toEqual(chosen);
    expect(onPick.mock.calls[0][0].getHours()).toBe(0);
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    expect(mockDismiss).toHaveBeenCalledWith('datePicker');
    unmount(renderer);
  });

  it('closes only the picker when dismissed through the header cross', () => {
    const renderer = render();
    const onPick = jest.fn();
    ReactTestRenderer.act(() => {
      sheets.pickDate(new Date(2026, 10, 15), onPick);
    });
    mockDismiss.mockClear();
    press(renderer, 'Close');
    expect(onPick).not.toHaveBeenCalled();
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    expect(mockDismiss).toHaveBeenCalledWith('datePicker');
    unmount(renderer);
  });

  it('moves between months with the shared icon buttons', () => {
    const renderer = render();
    ReactTestRenderer.act(() => {
      sheets.pickDate(new Date(2026, 10, 15), jest.fn());
    });
    press(renderer, 'Next month');
    expect(texts(renderer)).toContain(`${monthNames[11]} 2026`);
    press(renderer, 'Previous month');
    press(renderer, 'Previous month');
    expect(texts(renderer)).toContain(`${monthNames[9]} 2026`);
    unmount(renderer);
  });

  it('never renders a cancel label in the picker header', () => {
    const renderer = render();
    expect(texts(renderer)).not.toContain('Cancel');
    expect(button(renderer, 'Close')).toBeTruthy();
    unmount(renderer);
  });
});
