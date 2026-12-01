import { useEffect } from 'react';

export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000];

export function retryDelayMs(attempt: number): number | null {
  return RETRY_DELAYS_MS[attempt] ?? null;
}

type Subscribe<T> = (
  onNext: (value: T) => void,
  onError: (error: unknown) => void,
) => () => void;

interface RetryingSubscriptionOptions<T> {
  enabled: boolean;
  retryToken: number;
  subscribe: Subscribe<T>;
  prepare?: () => Promise<unknown>;
  onNext: (value: T) => void;
  onError: (error: unknown) => void;
  onRetry?: () => void;
}

export function useRetryingSubscription<T>({
  enabled,
  retryToken,
  subscribe,
  prepare,
  onNext,
  onError,
  onRetry,
}: RetryingSubscriptionOptions<T>): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;

    const attach = () => {
      if (cancelled) {
        return;
      }
      unsubscribe = subscribe(
        value => {
          if (cancelled) {
            return;
          }
          attempt = 0;
          onNext(value);
        },
        error => {
          if (cancelled) {
            return;
          }
          scheduleRetry(error);
        },
      );
    };

    const scheduleRetry = (error: unknown) => {
      const delay = retryDelayMs(attempt);
      if (delay === null) {
        onError(error);
        return;
      }
      attempt += 1;
      onRetry?.();
      timer = setTimeout(connect, delay);
    };

    const connect = () => {
      unsubscribe?.();
      unsubscribe = undefined;
      if (!prepare) {
        attach();
        return;
      }
      prepare().then(attach, error => {
        if (!cancelled) {
          scheduleRetry(error);
        }
      });
    };

    connect();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsubscribe?.();
    };
  }, [enabled, retryToken, subscribe, prepare, onNext, onError, onRetry]);
}
