import { parsePeriod, resolveRange } from '@/services/ai/ranges';

const fallback = { from: new Date(2026, 0, 1), to: new Date(2027, 0, 1) };

function day(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

describe('parsePeriod', () => {
  it('spans a single day, a whole month or a whole year', () => {
    const dayPeriod = parsePeriod('2026-12-03');
    expect(day(dayPeriod!.start)).toBe('2026-11-3');
    expect(day(dayPeriod!.end)).toBe('2026-11-4');

    const month = parsePeriod('2026-12');
    expect(day(month!.start)).toBe('2026-11-1');
    expect(day(month!.end)).toBe('2027-0-1');

    const year = parsePeriod('2026');
    expect(day(year!.start)).toBe('2026-0-1');
    expect(day(year!.end)).toBe('2027-0-1');
  });

  it('accepts unpadded dates and rejects impossible or malformed ones', () => {
    expect(day(parsePeriod('2026-2-5')!.start)).toBe('2026-1-5');
    expect(parsePeriod('2026-02-30')).toBeNull();
    expect(parsePeriod('2026-13')).toBeNull();
    expect(parsePeriod('last week')).toBeNull();
    expect(parsePeriod('1850')).toBeNull();
    expect(parsePeriod('')).toBeNull();
  });
});

describe('resolveRange', () => {
  it('uses the fallback for missing bounds and period ends for the to date', () => {
    const range = resolveRange('2026-12-02', '2026-12-02', fallback)!;
    expect(day(range.from)).toBe('2026-11-2');
    expect(day(range.to)).toBe('2026-11-3');
    expect(range.to.getHours()).toBe(0);

    expect(resolveRange(undefined, undefined, fallback)).toEqual(fallback);
    expect(day(resolveRange('2026-11', undefined, fallback)!.to)).toBe('2027-0-1');
    expect(resolveRange(undefined, '2026-10', fallback)!.from).toBe(fallback.from);
  });

  it('rejects malformed bounds and reversed ranges', () => {
    expect(resolveRange('soon', '2026-12', fallback)).toBeNull();
    expect(resolveRange('2026-12-05', '2026-12-02', fallback)).toBeNull();
  });
});
