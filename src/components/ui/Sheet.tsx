import { useEffect, useRef, type ReactNode } from 'react';
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetView,
  useBottomSheetModal,
} from '@gorhom/bottom-sheet';
import { Pressable, View, type StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';
import { useSheetRegistry } from './SheetRegistry';

export { BottomSheetModalProvider, BottomSheetTextInput };

interface SheetProps {
  name: string;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  cancelLabel?: string | null;
  snapPoints?: Array<string | number>;
  scroll?: boolean;
  onDismiss?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export function Sheet({
  name,
  title,
  actionLabel,
  onAction,
  cancelLabel = 'Cancel',
  snapPoints,
  scroll = true,
  onDismiss,
  children,
  footer,
}: SheetProps) {
  const ref = useRef<BottomSheetModal>(null);
  const { dismiss } = useBottomSheetModal();
  const { register } = useSheetRegistry();
  const theme = useTheme();

  useEffect(() => register(name, ref), [name, register]);

  const contentStyle: StyleProp<ViewStyle> = {
    paddingHorizontal: theme.space.screen,
    paddingBottom: 28,
    gap: 14,
  };

  return (
    <BottomSheetModal
      ref={ref}
      name={name}
      onDismiss={onDismiss}
      snapPoints={snapPoints}
      enableDynamicSizing={!snapPoints}
      enablePanDownToClose
      keyboardBehavior="extend"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      handleComponent={null}
      backgroundStyle={{
        backgroundColor: theme.colors.bg,
        borderTopLeftRadius: theme.radius.sheet,
        borderTopRightRadius: theme.radius.sheet,
      }}
    >
      <SheetHeader
        title={title}
        cancelLabel={cancelLabel}
        actionLabel={actionLabel}
        onCancel={() => dismiss(name)}
        onAction={onAction}
      />
      {scroll ? (
        <BottomSheetScrollView
          contentContainerStyle={contentStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
          {footer}
        </BottomSheetScrollView>
      ) : (
        <BottomSheetView style={contentStyle}>
          {children}
          {footer}
        </BottomSheetView>
      )}
    </BottomSheetModal>
  );
}

function SheetHeader({
  title,
  cancelLabel,
  actionLabel,
  onCancel,
  onAction,
}: {
  title?: string;
  cancelLabel?: string | null;
  actionLabel?: string;
  onCancel: () => void;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: theme.space.screen,
        paddingTop: 22,
        paddingBottom: title || cancelLabel ? 14 : 0,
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
      ) : cancelLabel ? (
        <Pressable onPress={onCancel} hitSlop={8} accessibilityRole="button">
          <AppText variant="body" color="muted">
            {cancelLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
