export interface Totals {
  income: number;
  expense: number;
  categories: Record<string, number>;
  entries: number;
}

export type TotalsMap = Record<string, Totals>;
