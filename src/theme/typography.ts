import type { TextStyle } from 'react-native';

export const fontFamily = 'BricolageGrotesque';

export const fontVariants = {
  display: { fontSize: 50, fontWeight: '800', letterSpacing: -2.2, lineHeight: 54 },
  h1: { fontSize: 36, fontWeight: '800', letterSpacing: -1.4, lineHeight: 37 },
  h2: { fontSize: 27, fontWeight: '700', letterSpacing: -0.8, lineHeight: 32 },
  amount: { fontSize: 44, fontWeight: '800', letterSpacing: -1.7, lineHeight: 50 },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.8, lineHeight: 30 },
  value: { fontSize: 24, fontWeight: '700', letterSpacing: -0.7, lineHeight: 28 },
  stat: { fontSize: 16, fontWeight: '700', lineHeight: 20 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 20 },
  bodyStrong: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
  button: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  segment: { fontSize: 14, fontWeight: '600', lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '500', lineHeight: 17 },
  chip: { fontSize: 13, fontWeight: '600', lineHeight: 17 },
  tab: { fontSize: 11, fontWeight: '600', lineHeight: 14 },
  axis: { fontSize: 10, fontWeight: '500', lineHeight: 12 },
} as const;

export type FontVariant = keyof typeof fontVariants;

export type FontTokens = TextStyle & {
  fontSize: number;
  fontWeight: TextStyle['fontWeight'];
  lineHeight: number;
};

export function font(variant: FontVariant): FontTokens {
  return fontVariants[variant] as FontTokens;
}
