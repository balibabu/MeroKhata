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
  monthsBetween,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  weekdayNames,
} from '@/lib/dates';

export interface TotalsKeys {
  days: string[];
  months: string[];
}

export interface PeriodRange {
  key: PeriodKey;
  start: Date;
  end: Date;
  label: string;
}

const ALL_TIME_FALLBACK_DAYS = 90;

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
        start: anchor ? startOfDay(anchor) : addDays(today, -(ALL_TIME_FALLBACK_DAYS - 1)),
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
  const firstMonth = startOfMonth(range.start);
  const currentMonth = startOfMonth(today);
  const monthCount = monthsBetween(firstMonth, currentMonth) + 1;
  const perBucket = Math.max(1, Math.ceil(monthCount / MAX_ALL_BUCKETS));
  for (let last = currentMonth; last >= firstMonth; last = addMonths(last, -perBucket)) {
    const naturalStart = addMonths(last, -(perBucket - 1));
    const start = naturalStart < firstMonth ? firstMonth : naturalStart;
    buckets.unshift({
      key: monthKey(start),
      label: `${monthNames[start.getMonth()]} ’${String(start.getFullYear()).slice(-2)}`,
      start,
      end: addMonths(last, 1),
    });
    if (start <= firstMonth) {
      break;
    }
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

export function dayKeysBetween(from: Date, to: Date): string[] {
  const keys: string[] = [];
  const days = daysBetween(from, to);
  for (let offset = 0; offset <= days; offset++) {
    keys.push(dayKey(addDays(from, offset)));
  }
  return keys;
}

export function monthKeysBetween(from: Date, to: Date): string[] {
  const keys: string[] = [];
  const months = monthsBetween(from, to);
  for (let offset = 0; offset <= months; offset++) {
    keys.push(monthKey(addMonths(from, offset)));
  }
  return keys;
}

export function expectedTotalsKeys(
  period: PeriodKey,
  now: Date = new Date(),
  since: Date | null = null,
): TotalsKeys {
  const today = startOfDay(now);
  const currentMonth = startOfMonth(today);
  const previousMonth = addMonths(currentMonth, -1);
  const days = dayKeysBetween(currentMonth, today);
  if (period === 'week') {
    return { days: dayKeysBetween(startOfWeek(today), today), months: [] };
  }
  if (period === 'month') {
    return { days, months: [] };
  }
  if (period === 'year') {
    const yearStart = startOfYear(today);
    if (previousMonth < yearStart) {
      return { days, months: [] };
    }
    return { days, months: monthKeysBetween(yearStart, previousMonth) };
  }
  const firstMonth = since ? startOfMonth(since) : addMonths(currentMonth, -3);
  if (previousMonth < firstMonth) {
    return { days, months: [] };
  }
  return { days, months: monthKeysBetween(firstMonth, previousMonth) };
}
