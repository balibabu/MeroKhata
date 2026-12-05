import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { BackHandler } from 'react-native';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';

export type SheetModalRef = RefObject<BottomSheetModal | null>;

interface SheetRegistryValue {
  register: (name: string, ref: SheetModalRef) => () => void;
  present: (name: string, data?: unknown) => boolean;
  dismiss: (name: string) => void;
  dismissed: (name: string) => void;
  dismissTop: () => boolean;
}

const SheetRegistryContext = createContext<SheetRegistryValue | null>(null);

export function SheetRegistryProvider({ children }: { children: ReactNode }) {
  const registry = useRef(new Map<string, SheetModalRef>());
  const presented = useRef<string[]>([]);

  const register = useCallback((name: string, ref: SheetModalRef) => {
    registry.current.set(name, ref);
    return () => {
      if (registry.current.get(name) === ref) {
        registry.current.delete(name);
        presented.current = presented.current.filter(item => item !== name);
      }
    };
  }, []);

  const forget = useCallback((name: string) => {
    presented.current = presented.current.filter(item => item !== name);
  }, []);

  const dismissTop = useCallback(() => {
    const name = presented.current[presented.current.length - 1];
    if (name === undefined) {
      return false;
    }
    forget(name);
    registry.current.get(name)?.current?.dismiss();
    return true;
  }, [forget]);

  const value = useMemo<SheetRegistryValue>(
    () => ({
      register,
      present: (name, data) => {
        const ref = registry.current.get(name);
        if (!ref?.current) {
          return false;
        }
        forget(name);
        presented.current.push(name);
        (ref.current.present as (payload?: unknown) => void)(data);
        return true;
      },
      dismiss: name => {
        forget(name);
        registry.current.get(name)?.current?.dismiss();
      },
      dismissed: forget,
      dismissTop,
    }),
    [register, forget, dismissTop],
  );

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', dismissTop);
    return () => subscription.remove();
  }, [dismissTop]);

  return <SheetRegistryContext.Provider value={value}>{children}</SheetRegistryContext.Provider>;
}

export function useSheetRegistry(): SheetRegistryValue {
  const context = useContext(SheetRegistryContext);
  if (!context) {
    throw new Error('useSheetRegistry must be used within a SheetRegistryProvider');
  }
  return context;
}
