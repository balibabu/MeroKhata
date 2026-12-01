import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Reanimated, { useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';

interface ToastContextValue {
  show: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
const TOAST_DURATION = 2400;
const TOAST_OFFSET = 108;

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((next: string) => {
    setVisible(next);
    setMessage(next);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setMessage(null), TOAST_DURATION);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <ToastHost message={visible} visible={message !== null} />
    </ToastContext.Provider>
  );
}

function ToastHost({
  message,
  visible,
}: {
  message: string | null;
  visible: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(16);

  useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, { duration: 250 });
    translateY.value = withTiming(visible ? 0 : 16, { duration: 250 });
  }, [visible, opacity, translateY]);

  if (!message) {
    return null;
  }

  const pill: StyleProp<ViewStyle> = {
    backgroundColor: theme.colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    boxShadow: `0 10px 24px ${theme.colors.shadow}`,
  };

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: TOAST_OFFSET + insets.bottom,
        alignItems: 'center',
      }}
    >
      <Reanimated.View style={[pill, { opacity, transform: [{ translateY }] }]}>
        <AppText variant="segment" color={theme.colors.bg} numberOfLines={2}>
          {message}
        </AppText>
      </Reanimated.View>
    </View>
  );
}
