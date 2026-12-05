import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { SheetRegistryProvider } from '@/components/ui/SheetRegistry';
import { DateFilterSheet } from '@/features/entries/DateFilterSheet';
import { DatePickerSheet } from '@/features/entries/DatePickerSheet';
import { SheetsProvider, useSheets } from '@/features/shell/SheetsContext';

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
      useImperativeHandle(ref, () => ({ present: mockPresent, dismiss: mockDismiss }), []);
      return createElement(NativeView, null, props.children);
    }),
    BottomSheetScrollView: ({ contentContainerStyle, children }: Record<string, unknown>) =>
      createElement(NativeView, { style: contentContainerStyle }, children),
    BottomSheetView: ({ style, children }: Record<string, unknown>) =>
      createElement(NativeView, { style }, children),
    BottomSheetTextInput: require('react-native').TextInput,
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
            <DateFilterSheet />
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

function texts(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAll(node => node.type === Text).map(node => String(node.props.children ?? ''));
}

function isPressable(node: ReactTestRenderer.ReactTestInstance) {
  const type = node.type as { displayName?: string; name?: string };
  if (typeof type === 'string') {
    return false;
  }
  return (type.displayName ?? type.name) === 'Pressable';
}

function pressLabel(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  const node = renderer.root.findAll(node => isPressable(node) && node.props.accessibilityLabel === label)[0];
  if (!node) {
    throw new Error(`No button "${label}"`);
  }
  ReactTestRenderer.act(() => {
    node.props.onPress();
  });
}

function pressText(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  let cursor: ReactTestRenderer.ReactTestInstance | null = renderer.root.find(
    node => node.type === Text && node.props.children === label,
  );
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

function open(renderer: ReactTestRenderer.ReactTestRenderer, range: Parameters<typeof sheets.openDateFilter>[0]) {
  const onChange = jest.fn();
  ReactTestRenderer.act(() => {
    sheets.openDateFilter(range, onChange);
  });
  mockPresent.mockClear();
  return onChange;
}

function pickFromPicker(date: Date) {
  ReactTestRenderer.act(() => {
    sheets.datePick!.onPick(date);
  });
}

beforeEach(() => {
  mockPresent = jest.fn();
  mockDismiss = jest.fn();
});

describe('DateFilterSheet', () => {
  it('shows the current range and applies each picked date straight away', () => {
    const renderer = render();
    const from = new Date(2026, 9, 1);
    const onChange = open(renderer, { from, to: null });
    expect(texts(renderer)).toContain('1 Oct 2026');
    expect(texts(renderer)).toContain('Any date');

    pressLabel(renderer, 'To date');
    expect(mockPresent).toHaveBeenCalledTimes(1);
    expect(sheets.datePick?.current).toEqual(from);
    const to = new Date(2026, 9, 31, 18, 45);
    pickFromPicker(to);
    expect(onChange).toHaveBeenLastCalledWith({ from, to: new Date(2026, 9, 31) });
    expect(texts(renderer)).toContain('31 Oct 2026');
    expect(texts(renderer)).not.toContain('Any date');
    unmount(renderer);
  });

  it('opens an empty bound on today and swaps bounds that end up the wrong way round', () => {
    const renderer = render();
    const onChange = open(renderer, { from: null, to: new Date(2026, 9, 10) });
    pressLabel(renderer, 'From date');
    expect(sheets.datePick?.current).toEqual(new Date(2026, 9, 10));
    pickFromPicker(new Date(2026, 9, 20));
    expect(onChange).toHaveBeenLastCalledWith({ from: new Date(2026, 9, 10), to: new Date(2026, 9, 20) });
    expect(texts(renderer)).toContain('10 Oct 2026');
    expect(texts(renderer)).toContain('20 Oct 2026');
    unmount(renderer);
  });

  it('starts the first bound on today when the range is empty', () => {
    const renderer = render();
    const before = Date.now();
    const onChange = open(renderer, null);
    pressLabel(renderer, 'From date');
    expect(sheets.datePick?.current.getTime()).toBeGreaterThanOrEqual(before);
    expect(sheets.datePick?.current.getTime()).toBeLessThanOrEqual(Date.now());
    pickFromPicker(new Date(2026, 9, 1));
    expect(onChange).toHaveBeenLastCalledWith({ from: new Date(2026, 9, 1), to: null });
    unmount(renderer);
  });

  it('clears both bounds, disables Clear while empty and closes with Done', () => {
    const renderer = render();
    const onChange = open(renderer, { from: new Date(2026, 9, 1), to: new Date(2026, 9, 10) });
    mockDismiss.mockClear();
    pressText(renderer, 'Clear');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(texts(renderer).filter(label => label === 'Any date')).toHaveLength(2);
    expect(
      renderer.root.findAll(
        node => isPressable(node) && node.findAll(child => child.type === Text && child.props.children === 'Clear').length > 0,
      )[0].props.disabled,
    ).toBe(true);
    pressText(renderer, 'Done');
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    expect(mockDismiss).toHaveBeenCalledWith('dateFilter');
    unmount(renderer);
  });
});
