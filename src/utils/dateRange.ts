import { startOfDay, formatShortDate, formatDateWithYear, monthNames } from '@/lib/dates';

export type DateBound = 'from' | 'to';

export interface DateRange {
  from: Date | null;
  to: Date | null;
}

export function normalizeDateRange(range: DateRange | null): DateRange | null {
  if (!range?.from && !range?.to) {
    return null;
  }
  const from = range.from ? startOfDay(range.from) : null;
  const to = range.to ? startOfDay(range.to) : null;
  if (from && to && from > to) {
    return { from: to, to: from };
  }
  return { from, to };
}

export function withDateBound(range: DateRange | null, bound: DateBound, date: Date): DateRange | null {
  return normalizeDateRange({ from: range?.from ?? null, to: range?.to ?? null, [bound]: date });
}

export function dateRangeKey(range: DateRange | null): string {
  if (!range) {
    return '';
  }
  return `${range.from?.getTime() ?? ''}|${range.to?.getTime() ?? ''}`;
}

function dayAndMonth(date: Date): string {
  return `${date.getDate()} ${monthNames[date.getMonth()]}`;
}

export function describeDateRange(range: DateRange, now: Date = new Date()): string {
  const { from, to } = range;
  if (!from) {
    return to ? `Until ${formatShortDate(to, now)}` : '';
  }
  if (!to) {
    return `Since ${formatShortDate(from, now)}`;
  }
  if (from.getFullYear() !== to.getFullYear()) {
    return `${formatDateWithYear(from)} – ${formatDateWithYear(to)}`;
  }
  const year = from.getFullYear() === now.getFullYear() ? '' : ` ${from.getFullYear()}`;
  return `${dayAndMonth(from)} – ${dayAndMonth(to)}${year}`;
}
