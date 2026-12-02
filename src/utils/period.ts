import type { PeriodKey } from '@/models/period';
import {
  addDays,
  addMonths,
  dayKey,
  daysBetween,
  endOfDay,
  endOfMonth,
  monthKey,
  monthNames,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  weekdayNames,
} from '@/lib/dates';

export interface PeriodRange {
  key: PeriodKey;
  start: Date;
  end: Date;
  label: string;
}

export function getPeriodRange(
  key: PeriodKey,
  now: Date = new Date(),
  anchor: Date | null = null,
): PeriodRange {
  const today = startOfDay(now);
  switch (key) {
    case 'week':
      return { key, start: startOfWeek(today), end: now, label: 'this week' };
    case 'month':
      return { key, start: startOfMonth(today), end: now, label: 'this month' };
    case 'year':
      return { key, start: startOfYear(today), end: now, label: 'this year' };
    case 'all':
      return {
        key,
        start: anchor ? startOfDay(anchor) : addDays(today, -89),
        end: now,
        label: 'all time',
      };
  }
}

export interface Bucket {
  key: string;
  label: string;
  start: Date;
  end: Date;
}

const MAX_ALL_BUCKETS = 8;
const WEEK_DAYS = 7;
const MONTHS = 12;

export function getBuckets(
  period: PeriodKey,
  now: Date = new Date(),
  anchor: Date | null = null,
): Bucket[] {
  const today = startOfDay(now);
  const buckets: Bucket[] = [];

  if (period === 'week') {
    const weekStart = startOfWeek(today);
    for (let offset = 0; offset < WEEK_DAYS; offset++) {
      const start = addDays(weekStart, offset);
      buckets.push({
        key: dayKey(start),
        label: weekdayNames[start.getDay()],
        start,
        end: endOfDay(start),
      });
    }
    return buckets;
  }

  if (period === 'month') {
    const monthStart = startOfMonth(today);
    const monthEnd = endOfMonth(today);
    const days = daysBetween(monthStart, monthEnd);
    for (let day = 1; day <= days; day += WEEK_DAYS) {
      const start = addDays(monthStart, day - 1);
      const weekEnd = addDays(start, WEEK_DAYS);
      buckets.push({
        key: dayKey(start),
        label: `${start.getDate()} ${monthNames[start.getMonth()]}`,
        start,
        end: weekEnd < monthEnd ? weekEnd : monthEnd,
      });
    }
    return buckets;
  }

  if (period === 'year') {
    const yearStart = startOfYear(today);
    for (let month = 0; month < MONTHS; month++) {
      const start = addMonths(yearStart, month);
      const isJanuary = month === 0;
      buckets.push({
        key: monthKey(start),
        label: isJanuary
          ? `${monthNames[0]} ’${String(start.getFullYear()).slice(-2)}`
          : monthNames[month],
        start,
        end: endOfMonth(start),
      });
    }
    return buckets;
  }

  const range = getPeriodRange('all', now, anchor);
  const span = Math.max(1, daysBetween(range.start, today) + 1);
  const bucketDays = Math.max(1, Math.ceil(span / MAX_ALL_BUCKETS));
  const count = Math.max(1, Math.ceil(span / bucketDays));
  const tomorrow = addDays(today, 1);
  for (let i = count - 1; i >= 0; i--) {
    const end = addDays(tomorrow, -i * bucketDays);
    const naturalStart = addDays(end, -bucketDays);
    const start = naturalStart < range.start ? range.start : naturalStart;
    buckets.push({
      key: dayKey(start),
      label: `${start.getDate()} ${monthNames[start.getMonth()]}`,
      start,
      end,
    });
  }
  return buckets;
}

export function findBucket<T extends Bucket>(buckets: T[], date: Date): T | null {
  for (const bucket of buckets) {
    if (date >= bucket.start && date < bucket.end) {
      return bucket;
    }
  }
  return null;
}
