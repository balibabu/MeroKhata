import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ThemePreference } from '@/theme/theme';
import { defaultPeriodKey, type PeriodKey } from '@/models/period';
import { useAuth } from './AuthProvider';
import { updateUserProfile } from '@/services/firestore/users';

interface PreferencesContextValue {
  theme: ThemePreference;
  setTheme: (preference: ThemePreference) => void;
  dashboardPeriod: PeriodKey;
  setDashboardPeriod: (period: PeriodKey) => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  theme: 'system',
  setTheme: () => {},
  dashboardPeriod: defaultPeriodKey,
  setDashboardPeriod: () => {},
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [localTheme, setLocalTheme] = useState<ThemePreference>('system');
  const [localPeriod, setLocalPeriod] = useState<PeriodKey>(defaultPeriodKey);
  const theme = profile?.theme ?? localTheme;
  const dashboardPeriod = profile?.dashboardPeriod ?? localPeriod;

  const setTheme = useCallback(
    (preference: ThemePreference) => {
      setLocalTheme(preference);
      if (user) {
        updateUserProfile(user.uid, { theme: preference });
      }
    },
    [user],
  );

  const setDashboardPeriod = useCallback(
    (period: PeriodKey) => {
      setLocalPeriod(period);
      if (user) {
        updateUserProfile(user.uid, { dashboardPeriod: period });
      }
    },
    [user],
  );

  const value = useMemo(
    () => ({ theme, setTheme, dashboardPeriod, setDashboardPeriod }),
    [theme, setTheme, dashboardPeriod, setDashboardPeriod],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
