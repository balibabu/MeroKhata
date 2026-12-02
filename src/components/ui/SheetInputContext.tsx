import { createContext, useContext, type ReactNode } from 'react';

const SheetInputContext = createContext(false);

export function SheetInputProvider({ children }: { children: ReactNode }) {
  return <SheetInputContext.Provider value>{children}</SheetInputContext.Provider>;
}

export function useInsideSheet(): boolean {
  return useContext(SheetInputContext);
}
