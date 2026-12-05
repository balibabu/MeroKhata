import { dateRangeKey, describeDateRange, normalizeDateRange, withDateBound } from '@/utils/dateRange';

const now = new Date(2026, 10, 15, 14, 30);
const oct1 = new Date(2026, 9, 1);
const oct31Evening = new Date(2026, 9, 31, 18, 45);
const oct31 = new Date(2026, 9, 31);
const nov5 = new Date(2026, 10, 5);

describe('normalizeDateRange', () => {
  it('drops a range without bounds and strips the time from the ones it keeps', () => {
    expect(normalizeDateRange(null)).toBeNull();
    expect(normalizeDateRange({ from: null, to: null })).toBeNull();
    expect(normalizeDateRange({ from: oct31Evening, to: null })).toEqual({ from: oct31, to: null });
    expect(normalizeDateRange({ from: null, to: oct31Evening })).toEqual({ from: null, to: oct31 });
  });

  it('swaps bounds that are the wrong way round and keeps a one-day range', () => {
    expect(normalizeDateRange({ from: nov5, to: oct1 })).toEqual({ from: oct1, to: nov5 });
    expect(normalizeDateRange({ from: oct31Evening, to: oct31 })).toEqual({ from: oct31, to: oct31 });
  });
});

describe('withDateBound', () => {
  it('sets the first bound on an empty range', () => {
    expect(withDateBound(null, 'from', oct1)).toEqual({ from: oct1, to: null });
    expect(withDateBound(null, 'to', oct31)).toEqual({ from: null, to: oct31 });
  });

  it('replaces one bound, keeps the other and removes a bound that empties the range', () => {
    expect(withDateBound({ from: oct1, to: oct31 }, 'to', nov5)).toEqual({ from: oct1, to: nov5 });
    expect(withDateBound({ from: null, to: oct31 }, 'to', null as unknown as Date)).toBeNull();
  });
});

describe('dateRangeKey', () => {
  it('is the same for equal ranges and differs as soon as a bound differs', () => {
    expect(dateRangeKey(null)).toBe('');
    expect(dateRangeKey({ from: oct1, to: null })).toBe(dateRangeKey({ from: new Date(oct1.getTime()), to: null }));
    expect(dateRangeKey({ from: oct1, to: oct31 })).not.toBe(dateRangeKey({ from: oct1, to: null }));
    expect(dateRangeKey({ from: oct1, to: oct31 })).not.toBe(dateRangeKey({ from: null, to: oct31 }));
  });
});

describe('describeDateRange', () => {
  it('names both bounds, adding years only when they differ or are not the current one', () => {
    expect(describeDateRange({ from: oct1, to: oct31 }, now)).toBe('1 Oct – 31 Oct');
    expect(describeDateRange({ from: new Date(2025, 0, 1), to: new Date(2025, 11, 31) }, now)).toBe(
      '1 Jan – 31 Dec 2025',
    );
    expect(describeDateRange({ from: new Date(2025, 11, 28), to: new Date(2026, 0, 3) }, now)).toBe(
      '28 Dec 2025 – 3 Jan 2026',
    );
  });

  it('describes open-ended ranges', () => {
    expect(describeDateRange({ from: oct1, to: null }, now)).toBe('Since 1 Oct');
    expect(describeDateRange({ from: new Date(2025, 11, 28), to: null }, now)).toBe('Since 28 Dec 2025');
    expect(describeDateRange({ from: null, to: oct31 }, now)).toBe('Until 31 Oct');
  });
});
