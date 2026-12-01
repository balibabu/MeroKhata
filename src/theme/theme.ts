import { palettes, type ColorMode, type Palette } from './colors';
import { font, fontVariants, type FontTokens, type FontVariant } from './typography';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Theme {
  mode: ColorMode;
  isDark: boolean;
  colors: Palette;
  font: (variant: FontVariant) => FontTokens;
  radius: {
    card: number;
    input: number;
    hero: number;
    pill: number;
    logo: number;
    badge: number;
    badgeSmall: number;
    tabBar: number;
    fab: number;
    sheet: number;
  };
  space: {
    screen: number;
    card: number;
    gap: number;
    tabBarHeight: number;
    tabBarOffset: number;
  };
}

export function buildTheme(mode: ColorMode): Theme {
  return {
    mode,
    isDark: mode === 'dark',
    colors: palettes[mode],
    font,
    radius: {
      card: 22,
      input: 14,
      hero: 28,
      pill: 999,
      logo: 18,
      badge: 14,
      badgeSmall: 12,
      tabBar: 26,
      fab: 19,
      sheet: 30,
    },
    space: {
      screen: 20,
      card: 16,
      gap: 12,
      tabBarHeight: 66,
      tabBarOffset: 14,
    },
  };
}

export const defaultTheme = buildTheme('light');

export const fontVariantNames = Object.keys(fontVariants) as FontVariant[];
