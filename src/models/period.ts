export type PeriodKey = 'week' | 'month' | 'year' | 'all';

export interface PeriodOption {
  value: PeriodKey;
  label: string;
}

export const periodOptions: PeriodOption[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All' },
];
