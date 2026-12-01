import {
  getCurrency,
  type CurrencyCode,
  type NumberGrouping,
} from '@/data/currencies';

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function groupDigits(digits: string, grouping: NumberGrouping): string {
  if (digits.length <= 3) {
    return digits;
  }
  if (grouping === 'lakh') {
    const lastThree = digits.slice(-3);
    const rest = digits.slice(0, -3);
    return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
  }
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatNumber(
  value: number,
  grouping: NumberGrouping = 'western',
  decimals = 2,
): string {
  const [integer, fraction = ''] = Math.abs(value).toFixed(decimals).split('.');
  const trimmed = decimals > 0 ? fraction.replace(/0+$/, '') : '';
  return `${groupDigits(integer, grouping)}${trimmed ? `.${trimmed}` : ''}`;
}

function trimZero(value: string): string {
  return value.replace(/\.0$/, '');
}

export function formatCompact(
  value: number,
  grouping: NumberGrouping = 'western',
): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) {
    return `${trimZero((abs / 1e9).toFixed(1))}B`;
  }
  if (abs >= 1e6) {
    return `${trimZero((abs / 1e6).toFixed(1))}M`;
  }
  if (abs >= 1e3) {
    return `${trimZero((abs / 1e3).toFixed(1))}K`;
  }
  return formatNumber(abs, grouping, 0);
}

export interface FormatMoneyOptions {
  sign?: 'auto' | 'always' | 'none';
  compact?: boolean;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode | string,
  options: FormatMoneyOptions = {},
): string {
  const { sign = 'auto', compact = false } = options;
  const { symbol, grouping, decimals } = getCurrency(currency);
  const abs = Math.abs(amount);
  const body = compact
    ? formatCompact(abs, grouping)
    : formatNumber(abs, grouping, decimals);
  const prefix =
    amount < 0 ? '−' : sign === 'always' && amount > 0 ? '+' : '';
  return `${prefix}${symbol}${body}`;
}

export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, '');
  if (cleaned === '' || cleaned === '.') {
    return null;
  }
  if (!/^\d*\.?\d*$/.test(cleaned)) {
    return null;
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return round2(value);
}

export function isValidAmount(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value > 0;
}
