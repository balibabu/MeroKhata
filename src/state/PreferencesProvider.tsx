import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ThemePreference } from '@/theme/theme';
import { useAuth } from './AuthProvider';
import { updateUserProfile } from '@/services/firestore/users';

interface PreferencesContextValue {
  theme: ThemePreference;
  setTheme: (preference: ThemePreference) => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  theme: 'system',
  setTheme: () => {},
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [localTheme, setLocalTheme] = useState<ThemePreference>('system');
  const theme = profile?.theme ?? localTheme;

  const setTheme = useCallback(
    (preference: ThemePreference) => {
      setLocalTheme(preference);
      if (user) {
        updateUserProfile(user.uid, { theme: preference }).catch(() => {});
      }
    },
    [user],
  );

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
