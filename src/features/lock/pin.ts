export const PIN_LENGTH = 4;

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function isCompletePin(value: string): boolean {
  return value.length === PIN_LENGTH && onlyDigits(value) === value;
}
