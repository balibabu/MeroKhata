import type { PeriodKey } from '@/models/period';
import {
  addDays,
  addMonths,
  dayKey,
  daysBetween,
  endOfDay,
  monthKey,
  monthNames,
  startOfDay,
  startOfMonth,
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
      return { key, start: addDays(today, -6), end: now, label: 'this week' };
    case 'month':
      return { key, start: addDays(today, -29), end: now, label: 'last 30 days' };
    case 'year':
      return {
        key,
        start: startOfMonth(addMonths(today, -11)),
        end: now,
        label: 'last 12 months',
      };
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

export function getBuckets(
  period: PeriodKey,
  now: Date = new Date(),
  anchor: Date | null = null,
): Bucket[] {
  const today = startOfDay(now);
  const buckets: Bucket[] = [];

  if (period === 'week') {
    for (let i = 6; i >= 0; i--) {
      const start = addDays(today, -i);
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
    for (let i = 4; i >= 0; i--) {
      const end = addDays(today, -i * 6 + 1);
      const start = addDays(end, -6);
      const labelDate = addDays(end, -1);
      buckets.push({
        key: dayKey(start),
        label: `${labelDate.getDate()} ${monthNames[labelDate.getMonth()]}`,
        start,
        end,
      });
    }
    return buckets;
  }

  if (period === 'year') {
    const thisMonth = startOfMonth(today);
    for (let i = 11; i >= 0; i--) {
      const start = startOfMonth(addMonths(thisMonth, -i));
      const end = startOfMonth(addMonths(start, 1));
      const isJanuary = start.getMonth() === 0;
      buckets.push({
        key: monthKey(start),
        label: isJanuary
          ? `${monthNames[0]} ’${String(start.getFullYear()).slice(-2)}`
          : monthNames[start.getMonth()],
        start,
        end,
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
