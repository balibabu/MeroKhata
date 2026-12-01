export type ColorMode = 'light' | 'dark';

export interface Palette {
  bg: string;
  card: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentOn: string;
  accentSoft: string;
  income: string;
  expense: string;
  heroBg: string;
  heroFg: string;
  scrim: string;
  shadow: string;
}

export const palettes: Record<ColorMode, Palette> = {
  light: {
    bg: '#edf0f7',
    card: '#ffffff',
    ink: '#0f1b3d',
    muted: '#5b6685',
    line: '#dde3f0',
    accent: '#2447f5',
    accentOn: '#ffffff',
    accentSoft: '#e3e9ff',
    income: '#077a59',
    expense: '#c8431d',
    heroBg: '#0f1b3d',
    heroFg: '#ffffff',
    scrim: 'rgba(15, 27, 61, 0.55)',
    shadow: 'rgba(15, 27, 61, 0.14)',
  },
  dark: {
    bg: '#0a0f1f',
    card: '#141b33',
    ink: '#e8ecf9',
    muted: '#8e98b8',
    line: '#222b4a',
    accent: '#8ea2ff',
    accentOn: '#0a0f1f',
    accentSoft: '#1d2750',
    income: '#3ccf9b',
    expense: '#ff8a6b',
    heroBg: '#8ea2ff',
    heroFg: '#0a0f1f',
    scrim: 'rgba(0, 0, 0, 0.6)',
    shadow: 'rgba(0, 0, 0, 0.4)',
  },
};

export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return hex;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
