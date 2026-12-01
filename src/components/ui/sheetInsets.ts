import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';

export const SHEET_BOTTOM_PADDING = 28;
const EDGE_TO_EDGE_IME_API_LEVEL = 35;

export function sheetBottomPadding(insetsBottom: number, keyboardVisible: boolean): number {
  return (keyboardVisible ? 0 : insetsBottom) + SHEET_BOTTOM_PADDING;
}

export function sheetKeyboardInputMode(os: string, apiLevel: number): 'adjustPan' | 'adjustResize' {
  if (os === 'android' && apiLevel >= EDGE_TO_EDGE_IME_API_LEVEL) {
    return 'adjustPan';
  }
  return 'adjustResize';
}

export const SHEET_KEYBOARD_INPUT_MODE = sheetKeyboardInputMode(
  Platform.OS,
  Number(Platform.Version),
);

export const KEYBOARD_RESIZES_WINDOW = SHEET_KEYBOARD_INPUT_MODE === 'adjustResize';

export const KEYBOARD_AVOID_BEHAVIOR = KEYBOARD_RESIZES_WINDOW ? undefined : 'padding';

export function useSheetBottomPadding(): number {
  const { bottom } = useSafeAreaInsets();
  return sheetBottomPadding(bottom, useKeyboardVisible());
}
