export type CurrencyCode =
  | 'NPR'
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'AUD'
  | 'CAD'
  | 'JPY'
  | 'KRW'
  | 'CNY'
  | 'AED'
  | 'SGD';

export type NumberGrouping = 'western' | 'lakh';

export interface Currency {
  code: CurrencyCode;
  symbol: string;
  label: string;
  grouping: NumberGrouping;
  decimals: number;
}

export const currencies: Currency[] = [
  { code: 'NPR', symbol: 'Rs.', label: 'Nepalese Rupee', grouping: 'lakh', decimals: 2 },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee', grouping: 'lakh', decimals: 2 },
  { code: 'USD', symbol: '$', label: 'US Dollar', grouping: 'western', decimals: 2 },
  { code: 'EUR', symbol: '€', label: 'Euro', grouping: 'western', decimals: 2 },
  { code: 'GBP', symbol: '£', label: 'British Pound', grouping: 'western', decimals: 2 },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar', grouping: 'western', decimals: 2 },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar', grouping: 'western', decimals: 2 },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen', grouping: 'western', decimals: 0 },
  { code: 'KRW', symbol: '₩', label: 'South Korean Won', grouping: 'western', decimals: 0 },
  { code: 'CNY', symbol: '¥', label: 'Chinese Yuan', grouping: 'western', decimals: 2 },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham', grouping: 'western', decimals: 2 },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar', grouping: 'western', decimals: 2 },
];

export const defaultCurrency: CurrencyCode = 'NPR';

const currencyIndex = new Map<CurrencyCode, Currency>(
  currencies.map(currency => [currency.code, currency]),
);

export function getCurrency(code: CurrencyCode | string | undefined): Currency {
  const key = (code ?? defaultCurrency) as CurrencyCode;
  return currencyIndex.get(key) ?? currencyIndex.get(defaultCurrency)!;
}
