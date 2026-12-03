import { dayKey } from '@/lib/dates';
import {
  dayKeysBetween,
  expectedTotalsKeys,
  findBucket,
  getBuckets,
  getPeriodRange,
  monthKeysBetween,
} from '@/utils/period';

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

  it('uses one bucket per calendar month when all time is short', () => {
    const buckets = getBuckets('all', now, anchor);
    expect(buckets.map(bucket => bucket.label)).toEqual(['Oct ’26', 'Nov ’26']);
    expect(dayKey(buckets[0].start)).toBe('2026-10-01');
    expect(dayKey(buckets[0].end)).toBe('2026-11-01');
    expect(dayKey(buckets[1].start)).toBe('2026-11-01');
    expect(dayKey(buckets[1].end)).toBe('2026-12-01');
  });

  it('coalesces a long history into at most eight whole-month buckets', () => {
    const buckets = getBuckets('all', now, new Date(2024, 0, 15));
    expect(buckets).toHaveLength(7);
    expect(buckets.map(bucket => bucket.label)).toEqual([
      'Jan ’24',
      'Jun ’24',
      'Nov ’24',
      'Apr ’25',
      'Sep ’25',
      'Feb ’26',
      'Jul ’26',
    ]);
    expect(dayKey(buckets[0].start)).toBe('2024-01-01');
    expect(dayKey(buckets[buckets.length - 1].end)).toBe('2026-12-01');
    for (let index = 1; index < buckets.length; index++) {
      expect(buckets[index].start.getTime()).toBe(buckets[index - 1].end.getTime());
    }
  });

  it('falls back to the last few months without an anchor', () => {
    const buckets = getBuckets('all', now);
    expect(buckets.map(bucket => bucket.label)).toEqual(['Aug ’26', 'Sep ’26', 'Oct ’26', 'Nov ’26']);
  });
});

describe('key ranges', () => {
  it('lists the day keys from start to end inclusive', () => {
    expect(dayKeysBetween(new Date(2026, 10, 28), new Date(2026, 11, 2))).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });

  it('lists the month keys from start to end inclusive', () => {
    expect(monthKeysBetween(new Date(2025, 10, 15), new Date(2026, 1, 1))).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });
});

describe('expectedTotalsKeys', () => {
  it('reads the days of the current week so far', () => {
    expect(expectedTotalsKeys('week', now)).toEqual({ days: ['2026-11-15'], months: [] });
    expect(expectedTotalsKeys('week', new Date(2026, 10, 18)).days).toEqual([
      '2026-11-15',
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
    ]);
  });

  it('reads the days of the current month so far', () => {
    const { days, months } = expectedTotalsKeys('month', now);
    expect(days).toHaveLength(15);
    expect(days[0]).toBe('2026-11-01');
    expect(days[14]).toBe('2026-11-15');
    expect(months).toEqual([]);
  });

  it('reads whole months for the year and days for the current one', () => {
    const { days, months } = expectedTotalsKeys('year', now);
    expect(months).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
    ]);
    expect(days).toHaveLength(15);
  });

  it('needs no month documents in January', () => {
    expect(expectedTotalsKeys('year', new Date(2026, 0, 20))).toEqual({
      days: dayKeysBetween(new Date(2026, 0, 1), new Date(2026, 0, 20)),
      months: [],
    });
  });

  it('reads every month since the workspace existed', () => {
    expect(expectedTotalsKeys('all', now, new Date(2026, 9, 5))).toEqual({
      days: dayKeysBetween(new Date(2026, 10, 1), now),
      months: ['2026-10'],
    });
    expect(expectedTotalsKeys('all', now, new Date(2024, 0, 5)).months).toHaveLength(34);
  });

  it('reads no months when the workspace is in its first month', () => {
    expect(expectedTotalsKeys('all', now, new Date(2026, 10, 5)).months).toEqual([]);
  });

  it('assumes a few months of history without a start date', () => {
    expect(expectedTotalsKeys('all', now).months).toEqual(['2026-08', '2026-09', '2026-10']);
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
