import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { buildTheme, defaultTheme, type Theme, type ThemePreference } from './theme';

const ThemeContext = createContext<Theme>(defaultTheme);

interface ThemeProviderProps {
  preference: ThemePreference;
  children: ReactNode;
}

export function ThemeProvider({ preference, children }: ThemeProviderProps) {
  const system = useColorScheme();
  const mode = preference === 'system' ? system ?? 'light' : preference;
  const theme = useMemo(() => buildTheme(mode), [mode]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

type StyleObject = ViewStyle | TextStyle | ImageStyle;

export function useThemedStyles<T extends Record<string, StyleObject>>(
  factory: (theme: Theme) => T,
): T {
  const theme = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)), [theme, factory]);
}
