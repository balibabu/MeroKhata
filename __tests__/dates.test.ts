import {
  addDays,
  addMonths,
  dayKey,
  daysBetween,
  formatDayHeading,
  formatLongDate,
  formatShortDate,
  fromDayKey,
  isSameDay,
  monthKey,
  startOfDay,
  startOfMonth,
} from '@/lib/dates';

const now = new Date(2026, 10, 15, 14, 30);

describe('startOfDay', () => {
  it('strips the time component', () => {
    const start = startOfDay(now);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(start.getDate()).toBe(15);
  });
});

describe('addDays / addMonths', () => {
  it('adds days across month boundaries', () => {
    expect(dayKey(addDays(now, 20))).toBe('2026-12-05');
    expect(dayKey(addDays(now, -15))).toBe('2026-10-31');
  });

  it('adds months without day overflow', () => {
    expect(dayKey(addMonths(new Date(2026, 0, 31), 1))).toBe('2026-02-01');
    expect(monthKey(addMonths(startOfMonth(now), -11))).toBe('2025-12');
  });
});

describe('daysBetween', () => {
  it('counts whole days', () => {
    expect(daysBetween(new Date(2026, 10, 9), now)).toBe(6);
    expect(daysBetween(now, now)).toBe(0);
    expect(daysBetween(new Date(2026, 10, 20), now)).toBe(-5);
  });
});

describe('keys', () => {
  it('formats day keys with padding', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(fromDayKey('2026-01-05')?.getMonth()).toBe(0);
    expect(fromDayKey('nope')).toBeNull();
  });

  it('formats month keys', () => {
    expect(monthKey(new Date(2026, 10, 15))).toBe('2026-11');
  });

  it('compares days only', () => {
    expect(isSameDay(new Date(2026, 10, 15, 1), new Date(2026, 10, 15, 23))).toBe(true);
  });
});

describe('formatDayHeading', () => {
  it('uses relative labels for today and yesterday', () => {
    expect(formatDayHeading(now, now)).toBe('Today');
    expect(formatDayHeading(new Date(2026, 10, 14), now)).toBe('Yesterday');
  });

  it('formats weekday, day and month', () => {
    expect(formatDayHeading(new Date(2026, 10, 9), now)).toBe('Mon, 9 Nov');
  });

  it('appends the year for other years', () => {
    expect(formatDayHeading(new Date(2025, 11, 31), now)).toBe('Wed, 31 Dec 2025');
  });
});

describe('formatShortDate / formatLongDate', () => {
  it('omits the current year in short format', () => {
    expect(formatShortDate(new Date(2026, 10, 9), now)).toBe('9 Nov');
    expect(formatShortDate(new Date(2025, 10, 9), now)).toBe('9 Nov 2025');
  });

  it('always includes the year in long format', () => {
    expect(formatLongDate(new Date(2026, 10, 9))).toBe('Mon, 9 Nov 2026');
  });
});
