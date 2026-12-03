import { useSyncExternalStore } from 'react';
import { dayKey } from '@/lib/dates';

function noopSubscribe(): () => void {
  return () => {};
}

export function useToday(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => dayKey(new Date()),
    () => dayKey(new Date()),
  );
}
