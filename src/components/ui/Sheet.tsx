import { useEffect, useRef, type ReactNode } from 'react';
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetView,
  type BottomSheetProps,
} from '@gorhom/bottom-sheet';
import { Pressable, View, type StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { SheetInputProvider } from './SheetInputContext';
import { useSheetRegistry } from './SheetRegistry';
import { SHEET_KEYBOARD_INPUT_MODE, useSheetBottomPadding } from './sheetInsets';

export { BottomSheetModalProvider, BottomSheetTextInput };

const PAN_ACTIVE_OFFSET_Y: [number, number] = [-10, 10];
const PAN_FAIL_OFFSET_X: [number, number] = [-10, 10];

interface SheetProps {
  name: string;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  dismissible?: boolean;
  snapPoints?: Array<string | number>;
  scroll?: boolean;
  keyboardBehavior?: BottomSheetProps['keyboardBehavior'];
  onDismiss?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export function Sheet({
  name,
  title,
  actionLabel,
  onAction,
  dismissible = true,
  snapPoints,
  scroll = true,
  keyboardBehavior = 'interactive',
  onDismiss,
  children,
  footer,
}: SheetProps) {
  const ref = useRef<BottomSheetModal>(null);
  const { register, dismiss, dismissed } = useSheetRegistry();
  const insets = useSafeAreaInsets();
  const bottomPadding = useSheetBottomPadding();
  const theme = useTheme();

  useEffect(() => register(name, ref), [name, register]);

  const contentStyle: StyleProp<ViewStyle> = {
    paddingHorizontal: theme.space.screen,
    paddingTop: 22,
    paddingBottom: bottomPadding,
    gap: 14,
  };

  const header = (
    <SheetHeader
      title={title}
      actionLabel={actionLabel}
      onAction={onAction}
      onClose={dismissible ? () => dismiss(name) : undefined}
    />
  );

  return (
    <BottomSheetModal
      ref={ref}
      name={name}
      stackBehavior="push"
      onDismiss={() => {
        dismissed(name);
        onDismiss?.();
      }}
      snapPoints={snapPoints}
      enableDynamicSizing={!snapPoints}
      enablePanDownToClose
      topInset={insets.top}
      keyboardBehavior={keyboardBehavior}
      keyboardBlurBehavior="restore"
      android_keyboardInputMode={SHEET_KEYBOARD_INPUT_MODE}
      activeOffsetY={PAN_ACTIVE_OFFSET_Y}
      failOffsetX={PAN_FAIL_OFFSET_X}
      handleComponent={null}
      backgroundStyle={{
        backgroundColor: theme.colors.bg,
        borderTopLeftRadius: theme.radius.sheet,
        borderTopRightRadius: theme.radius.sheet,
      }}
    >
      <SheetInputProvider>
        {scroll ? (
          <BottomSheetScrollView
            contentContainerStyle={contentStyle}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {header}
            {children}
            {footer}
          </BottomSheetScrollView>
        ) : (
          <BottomSheetView style={contentStyle}>
            {header}
            {children}
            {footer}
          </BottomSheetView>
        )}
      </SheetInputProvider>
    </BottomSheetModal>
  );
}

function SheetHeader({
  title,
  actionLabel,
  onAction,
  onClose,
}: {
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
}) {
  if (!title && !actionLabel && !onClose) {
    return null;
  }
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <AppText variant="h2" style={{ flex: 1 }}>
        {title ?? ''}
      </AppText>
      {actionLabel ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <AppText variant="bodyStrong" color="accent">
            {actionLabel}
          </AppText>
        </Pressable>
      ) : onClose ? (
        <IconButton icon="close" label="Close" onPress={onClose} />
      ) : null}
    </View>
  );
}
