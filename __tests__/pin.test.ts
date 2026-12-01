import { PIN_LENGTH, isCompletePin, onlyDigits } from '@/features/lock/pin';

describe('pin helpers', () => {
  it('uses a four digit PIN', () => {
    expect(PIN_LENGTH).toBe(4);
  });

  it('strips everything that is not a digit', () => {
    expect(onlyDigits('1a2 3-4')).toBe('1234');
    expect(onlyDigits('')).toBe('');
  });

  it('treats exactly four digits as complete', () => {
    expect(isCompletePin('1234')).toBe(true);
    expect(isCompletePin('123')).toBe(false);
    expect(isCompletePin('12345')).toBe(false);
    expect(isCompletePin('12a4')).toBe(false);
    expect(isCompletePin('')).toBe(false);
  });
});
