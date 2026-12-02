import { dayKey } from '@/lib/dates';
import { findBucket, getBuckets, getPeriodRange } from '@/utils/period';

const now = new Date(2026, 10, 15, 14, 30);
const anchor = new Date(2026, 9, 1, 9);

describe('getPeriodRange', () => {
  it('starts the week on Sunday and ends it now', () => {
    const range = getPeriodRange('week', now);
    expect(dayKey(range.start)).toBe('2026-11-15');
    expect(range.start.getDay()).toBe(0);
    expect(range.end).toBe(now);
    expect(range.label).toBe('this week');
  });

  it('keeps the same week from Sunday through Saturday', () => {
    const monday = new Date(2026, 10, 16, 9);
    const saturday = new Date(2026, 10, 21, 23, 59);
    expect(dayKey(getPeriodRange('week', monday).start)).toBe('2026-11-15');
    expect(dayKey(getPeriodRange('week', saturday).start)).toBe('2026-11-15');
    expect(dayKey(getPeriodRange('week', new Date(2026, 10, 22)).start)).toBe('2026-11-22');
  });

  it('spans the calendar month up to now', () => {
    const range = getPeriodRange('month', now);
    expect(dayKey(range.start)).toBe('2026-11-01');
    expect(range.end).toBe(now);
    expect(range.label).toBe('this month');
  });

  it('spans the calendar year up to now', () => {
    const range = getPeriodRange('year', now);
    expect(dayKey(range.start)).toBe('2026-01-01');
    expect(range.end).toBe(now);
    expect(range.label).toBe('this year');
  });

  it('uses the anchor date for all time', () => {
    expect(getPeriodRange('all', now, anchor).start.getDate()).toBe(1);
    expect(getPeriodRange('all', now, null).start.getMonth()).toBe(7);
    expect(getPeriodRange('all', now).label).toBe('all time');
  });
});

describe('getBuckets', () => {
  it('creates one bucket per day of the calendar week', () => {
    const buckets = getBuckets('week', now);
    expect(buckets.map(bucket => bucket.label)).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ]);
    expect(buckets[0].start.getDate()).toBe(15);
    expect(buckets[6].end.getDate()).toBe(22);
    expect(buckets[6].end.getDay()).toBe(0);
  });

  it('keeps the full week even in the middle of one', () => {
    const buckets = getBuckets('week', new Date(2026, 10, 18));
    expect(buckets).toHaveLength(7);
    expect(buckets[0].start.getDate()).toBe(15);
    expect(buckets[6].start.getDate()).toBe(21);
  });

  it('splits the month into weeks starting on the first', () => {
    const buckets = getBuckets('month', now);
    expect(buckets.map(bucket => bucket.label)).toEqual([
      '1 Nov',
      '8 Nov',
      '15 Nov',
      '22 Nov',
      '29 Nov',
    ]);
    expect(buckets[0].start.getDate()).toBe(1);
    expect(buckets[0].end.getDate()).toBe(8);
    expect(buckets[4].start.getDate()).toBe(29);
    expect(dayKey(buckets[4].end)).toBe('2026-12-01');
  });

  it('trims the last week of a shorter month', () => {
    const buckets = getBuckets('month', new Date(2027, 1, 10));
    expect(buckets.map(bucket => bucket.label)).toEqual(['1 Feb', '8 Feb', '15 Feb', '22 Feb']);
    expect(dayKey(buckets[3].end)).toBe('2027-03-01');
    expect(getBuckets('month', new Date(2028, 1, 10))).toHaveLength(5);
  });

  it('creates calendar month buckets for the year', () => {
    const buckets = getBuckets('year', now);
    expect(buckets).toHaveLength(12);
    expect(buckets[0].label).toBe('Jan ’26');
    expect(buckets[1].label).toBe('Feb');
    expect(buckets[11].label).toBe('Dec');
    expect(buckets[0].start.getMonth()).toBe(0);
    expect(buckets[11].end.getMonth()).toBe(0);
    expect(buckets[11].end.getFullYear()).toBe(2027);
    for (let index = 1; index < buckets.length; index++) {
      expect(buckets[index].start.getTime()).toBe(buckets[index - 1].end.getTime());
    }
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
    expect(findBucket(buckets, new Date(2026, 10, 18, 23, 59))?.label).toBe('Wed');
    expect(findBucket(buckets, new Date(2026, 10, 15, 0, 0))?.label).toBe('Sun');
    expect(findBucket(buckets, new Date(2026, 10, 14, 23, 59))).toBeNull();
    expect(findBucket(buckets, new Date(2026, 10, 22))).toBeNull();
  });
});
