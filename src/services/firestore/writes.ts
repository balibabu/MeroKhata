import { describeError } from '@/lib/errors';

export interface WriteFailure {
  label: string;
  message: string;
}

export const RESTORED_WRITES_DELAY_MS = 1500;

type PendingListener = (pending: number) => void;
type FailureListener = (failure: WriteFailure) => void;

let pending = 0;
const pendingListeners = new Set<PendingListener>();
const failureListeners = new Set<FailureListener>();

function setPending(next: number): void {
  pending = next;
  pendingListeners.forEach(listener => listener(next));
}

export function subscribePendingWrites(listener: PendingListener): () => void {
  pendingListeners.add(listener);
  return () => {
    pendingListeners.delete(listener);
  };
}

export function pendingWrites(): number {
  return pending;
}

export function subscribeWriteFailures(listener: FailureListener): () => void {
  failureListeners.add(listener);
  return () => {
    failureListeners.delete(listener);
  };
}

export function formatWriteFailure(failure: WriteFailure): string {
  return `${failure.label} not saved. ${failure.message}`;
}

export function trackWrite(label: string, write: Promise<unknown>): void {
  setPending(pending + 1);
  write.then(
    () => setPending(pending - 1),
    error => {
      setPending(pending - 1);
      const failure: WriteFailure = { label, message: describeError(error) };
      failureListeners.forEach(listener => listener(failure));
    },
  );
}

export function trackRestoredWrites(write: Promise<unknown>, delayMs = RESTORED_WRITES_DELAY_MS): void {
  let counting = false;
  const settle = () => {
    clearTimeout(timer);
    if (counting) {
      setPending(pending - 1);
    }
  };
  const timer = setTimeout(() => {
    counting = true;
    setPending(pending + 1);
  }, delayMs);
  write.then(settle, settle);
}
