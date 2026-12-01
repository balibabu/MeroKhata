import { findBucket, getBuckets, getPeriodRange } from '@/utils/period';

const now = new Date(2026, 10, 15, 14, 30);
const anchor = new Date(2026, 9, 1, 9);

describe('getPeriodRange', () => {
  it('covers the last seven days for the week', () => {
    const range = getPeriodRange('week', now);
    expect(range.start.getDate()).toBe(9);
    expect(range.label).toBe('this week');
  });

  it('covers the last thirty days for the month', () => {
    const range = getPeriodRange('month', now);
    expect(range.start.getMonth()).toBe(9);
    expect(range.start.getDate()).toBe(17);
    expect(range.label).toBe('last 30 days');
  });

  it('starts eleven months back for the year', () => {
    const range = getPeriodRange('year', now);
    expect(`${range.start.getFullYear()}-${range.start.getMonth()}`).toBe('2025-11');
    expect(range.label).toBe('last 12 months');
  });

  it('uses the anchor date for all time', () => {
    expect(getPeriodRange('all', now, anchor).start.getDate()).toBe(1);
    expect(getPeriodRange('all', now, null).start.getMonth()).toBe(7);
    expect(getPeriodRange('all', now).label).toBe('all time');
  });
});

describe('getBuckets', () => {
  it('creates one bucket per day for the week ending today', () => {
    const buckets = getBuckets('week', now);
    expect(buckets.map(bucket => bucket.label)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ]);
    expect(buckets[6].start.getDate()).toBe(15);
    expect(buckets[0].end.getDate()).toBe(10);
  });

  it('creates five six-day buckets for the month', () => {
    const buckets = getBuckets('month', now);
    expect(buckets).toHaveLength(5);
    expect(buckets.map(bucket => bucket.label)).toEqual([
      '22 Oct',
      '28 Oct',
      '3 Nov',
      '9 Nov',
      '15 Nov',
    ]);
    expect(buckets[4].start.getDate()).toBe(10);
    expect(buckets[4].end.getDate()).toBe(16);
  });

  it('creates calendar month buckets for the year', () => {
    const buckets = getBuckets('year', now);
    expect(buckets).toHaveLength(12);
    expect(buckets[0].label).toBe('Dec');
    expect(buckets[1].label).toBe('Jan ’26');
    expect(buckets[11].label).toBe('Nov');
    expect(buckets[11].end.getMonth()).toBe(11);
  });

  it('splits all time into at most eight buckets from the anchor', () => {
    const buckets = getBuckets('all', now, anchor);
    expect(buckets).toHaveLength(8);
    expect(buckets[0].start.getDate()).toBe(1);
    expect(buckets[0].start.getMonth()).toBe(9);
    expect(buckets[7].end.getDate()).toBe(16);
    for (let index = 1; index < buckets.length; index++) {
      expect(buckets[index].start.getTime()).toBe(buckets[index - 1].end.getTime());
    }
  });

  it('falls back to a ninety day window without an anchor', () => {
    const buckets = getBuckets('all', now);
    const span = buckets[buckets.length - 1].end.getTime() - buckets[0].start.getTime();
    expect(Math.round(span / 86_400_000)).toBe(90);
  });
});

describe('findBucket', () => {
  it('returns the bucket containing the date', () => {
    const buckets = getBuckets('week', now);
    expect(findBucket(buckets, new Date(2026, 10, 12, 23, 59))?.label).toBe('Thu');
    expect(findBucket(buckets, new Date(2026, 10, 9, 0, 0))?.label).toBe('Mon');
    expect(findBucket(buckets, new Date(2026, 10, 8, 23, 59))).toBeNull();
    expect(findBucket(buckets, new Date(2026, 10, 16))).toBeNull();
  });
});
