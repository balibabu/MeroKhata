import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';

export type SheetModalRef = RefObject<BottomSheetModal | null>;

interface SheetRegistryValue {
  register: (name: string, ref: SheetModalRef) => () => void;
  present: (name: string, data?: unknown) => boolean;
}

const SheetRegistryContext = createContext<SheetRegistryValue | null>(null);

export function SheetRegistryProvider({ children }: { children: ReactNode }) {
  const registry = useRef(new Map<string, SheetModalRef>());

  const register = useCallback((name: string, ref: SheetModalRef) => {
    registry.current.set(name, ref);
    return () => {
      if (registry.current.get(name) === ref) {
        registry.current.delete(name);
      }
    };
  }, []);

  const present = useCallback((name: string, data?: unknown) => {
    const ref = registry.current.get(name);
    if (!ref?.current) {
      return false;
    }
    (ref.current.present as (payload?: unknown) => void)(data);
    return true;
  }, []);

  const value = useMemo(() => ({ register, present }), [register, present]);
  return <SheetRegistryContext.Provider value={value}>{children}</SheetRegistryContext.Provider>;
}

export function useSheetRegistry(): SheetRegistryValue {
  const context = useContext(SheetRegistryContext);
  if (!context) {
    throw new Error('useSheetRegistry must be used within a SheetRegistryProvider');
  }
  return context;
}
