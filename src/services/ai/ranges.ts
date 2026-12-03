export interface DayRange {
  from: Date;
  to: Date;
}

interface Period {
  start: Date;
  end: Date;
}

const FULL_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const MONTH = /^(\d{4})-(\d{1,2})$/;
const YEAR = /^(\d{4})$/;
const MIN_YEAR = 1990;
const MAX_YEAR = 2200;

function checked(year: number, monthIndex: number, day: number): Date | null {
  if (year < MIN_YEAR || year > MAX_YEAR) {
    return null;
  }
  const date = new Date(year, monthIndex, day);
  if (date.getFullYear() !== year || date.getMonth() !== monthIndex || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function parsePeriod(value: string): Period | null {
  const trimmed = value.trim();
  const full = FULL_DATE.exec(trimmed);
  if (full) {
    const start = checked(Number(full[1]), Number(full[2]) - 1, Number(full[3]));
    return start ? { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1) } : null;
  }
  const month = MONTH.exec(trimmed);
  if (month) {
    const start = checked(Number(month[1]), Number(month[2]) - 1, 1);
    return start ? { start, end: new Date(start.getFullYear(), start.getMonth() + 1, 1) } : null;
  }
  const year = YEAR.exec(trimmed);
  if (year) {
    const start = checked(Number(year[1]), 0, 1);
    return start ? { start, end: new Date(start.getFullYear() + 1, 0, 1) } : null;
  }
  return null;
}

export function resolveRange(fromValue: unknown, toValue: unknown, fallback: DayRange): DayRange | null {
  const from = fromValue === undefined || fromValue === null || fromValue === '' ? null : parsePeriod(String(fromValue));
  const to = toValue === undefined || toValue === null || toValue === '' ? null : parsePeriod(String(toValue));
  const fromRequested = !(fromValue === undefined || fromValue === null || fromValue === '');
  const toRequested = !(toValue === undefined || toValue === null || toValue === '');
  if ((fromRequested && !from) || (toRequested && !to)) {
    return null;
  }
  const start = from?.start ?? fallback.from;
  const end = to?.end ?? fallback.to;
  if (start >= end) {
    return null;
  }
  return { from: start, to: end };
}
