import {
  formatCompact,
  formatMoney,
  formatNumber,
  groupDigits,
  isValidAmount,
  parseAmount,
  round2,
} from '@/lib/money';

describe('groupDigits', () => {
  it('keeps numbers up to three digits untouched', () => {
    expect(groupDigits('7', 'western')).toBe('7');
    expect(groupDigits('999', 'lakh')).toBe('999');
  });

  it('groups western style in thousands', () => {
    expect(groupDigits('1000', 'western')).toBe('1,000');
    expect(groupDigits('1234567', 'western')).toBe('1,234,567');
  });

  it('groups lakh style with the last three digits separated', () => {
    expect(groupDigits('1000', 'lakh')).toBe('1,000');
    expect(groupDigits('100000', 'lakh')).toBe('1,00,000');
    expect(groupDigits('1234567', 'lakh')).toBe('12,34,567');
    expect(groupDigits('9876543210', 'lakh')).toBe('9,87,65,43,210');
  });
});

describe('formatNumber', () => {
  it('drops trailing zeros from fractions', () => {
    expect(formatNumber(1250, 'western')).toBe('1,250');
    expect(formatNumber(1250.5, 'western')).toBe('1,250.5');
    expect(formatNumber(1250.25, 'western')).toBe('1,250.25');
    expect(formatNumber(1250.0, 'western', 0)).toBe('1,250');
  });

  it('respects the decimals setting', () => {
    expect(formatNumber(1250.567, 'western', 2)).toBe('1,250.57');
    expect(formatNumber(1250.567, 'western', 0)).toBe('1,251');
  });

  it('always uses the absolute value', () => {
    expect(formatNumber(-42.5, 'western')).toBe('42.5');
  });
});

describe('formatMoney', () => {
  it('prefixes the currency symbol without a space', () => {
    expect(formatMoney(1250, 'NPR')).toBe('Rs.1,250');
    expect(formatMoney(1250, 'USD')).toBe('$1,250');
    expect(formatMoney(125000, 'INR')).toBe('₹1,25,000');
  });

  it('uses a real minus sign for negatives by default', () => {
    expect(formatMoney(-1250, 'NPR')).toBe('−Rs.1,250');
  });

  it('adds a plus sign when requested', () => {
    expect(formatMoney(1250, 'USD', { sign: 'always' })).toBe('+$1,250');
    expect(formatMoney(-1250, 'USD', { sign: 'always' })).toBe('−$1,250');
    expect(formatMoney(0, 'USD', { sign: 'always' })).toBe('$0');
  });

  it('supports compact formatting', () => {
    expect(formatMoney(50000, 'NPR', { compact: true })).toBe('Rs.50K');
    expect(formatMoney(1500000, 'USD', { compact: true })).toBe('$1.5M');
    expect(formatMoney(999, 'USD', { compact: true })).toBe('$999');
  });

  it('falls back to the default currency for unknown codes', () => {
    expect(formatMoney(10, 'XYZ')).toBe('Rs.10');
  });

  it('omits decimals for zero-decimal currencies', () => {
    expect(formatMoney(1250.9, 'JPY')).toBe('¥1,251');
  });
});

describe('formatCompact', () => {
  it('uses K, M and B suffixes', () => {
    expect(formatCompact(999)).toBe('999');
    expect(formatCompact(1000)).toBe('1K');
    expect(formatCompact(12500)).toBe('12.5K');
    expect(formatCompact(2000000)).toBe('2M');
    expect(formatCompact(3000000000)).toBe('3B');
  });
});

describe('parseAmount', () => {
  it('accepts digits with a decimal separator', () => {
    expect(parseAmount('0')).toBe(0);
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('1,234.50')).toBe(1234.5);
    expect(parseAmount(' 42 ')).toBe(42);
    expect(parseAmount('12.')).toBe(12);
  });

  it('returns null for invalid input', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('.')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('12.3.4')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
  });

  it('rounds to two decimals', () => {
    expect(parseAmount('1.005')).toBe(1.01);
    expect(parseAmount('19.999')).toBe(20);
  });
});

describe('isValidAmount', () => {
  it('requires a positive finite number', () => {
    expect(isValidAmount(0)).toBe(false);
    expect(isValidAmount(-5)).toBe(false);
    expect(isValidAmount(null)).toBe(false);
    expect(isValidAmount(Number.NaN)).toBe(false);
    expect(isValidAmount(0.01)).toBe(true);
    expect(isValidAmount(99)).toBe(true);
  });
});

describe('round2', () => {
  it('rounds to two decimal places', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(10.125)).toBe(10.13);
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});
