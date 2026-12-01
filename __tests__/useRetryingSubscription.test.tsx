import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { RETRY_DELAYS_MS, retryDelayMs, useRetryingSubscription } from '@/lib/useRetryingSubscription';

describe('retryDelayMs', () => {
  it('backs off through the configured delays and then gives up', () => {
    RETRY_DELAYS_MS.forEach((delay, attempt) => {
      expect(retryDelayMs(attempt)).toBe(delay);
    });
    expect(retryDelayMs(RETRY_DELAYS_MS.length)).toBeNull();
    expect(retryDelayMs(99)).toBeNull();
  });

  it('waits longer after each failure', () => {
    for (let attempt = 1; attempt < RETRY_DELAYS_MS.length; attempt += 1) {
      expect(RETRY_DELAYS_MS[attempt]).toBeGreaterThan(RETRY_DELAYS_MS[attempt - 1]);
    }
  });
});

type Listener = { next: (value: string) => void; error: (error: unknown) => void };

function setup(options: { prepare?: () => Promise<unknown> } = {}) {
  const listeners: Listener[] = [];
  const unsubscribed: boolean[] = [];
  const next = jest.fn();
  const error = jest.fn();
  const retry = jest.fn();
  const subscribe = jest.fn((onNext: (value: string) => void, onError: (err: unknown) => void) => {
    listeners.push({ next: onNext, error: onError });
    unsubscribed.push(false);
    const index = unsubscribed.length - 1;
    return () => {
      unsubscribed[index] = true;
    };
  });

  function Probe({ token }: { token: number }) {
    useRetryingSubscription<string>({
      enabled: true,
      retryToken: token,
      subscribe,
      prepare: options.prepare,
      onNext: next,
      onError: error,
      onRetry: retry,
    });
    return null;
  }

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<Probe token={0} />);
  });

  const fail = (reason: Error) =>
    ReactTestRenderer.act(() => {
      listeners[listeners.length - 1].error(reason);
    });
  const succeed = (value: string) =>
    ReactTestRenderer.act(() => {
      listeners[listeners.length - 1].next(value);
    });
  const advance = (ms: number) =>
    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(ms);
    });
  const setToken = (token: number) =>
    ReactTestRenderer.act(() => {
      renderer.update(<Probe token={token} />);
    });
  const unmount = () =>
    ReactTestRenderer.act(() => {
      renderer.unmount();
    });

  return { listeners, unsubscribed, next, error, retry, subscribe, fail, succeed, advance, setToken, unmount };
}

describe('useRetryingSubscription', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('subscribes once and forwards values', () => {
    const harness = setup();
    expect(harness.subscribe).toHaveBeenCalledTimes(1);
    harness.succeed('a');
    harness.succeed('b');
    expect(harness.next).toHaveBeenNthCalledWith(1, 'a');
    expect(harness.next).toHaveBeenNthCalledWith(2, 'b');
    expect(harness.retry).not.toHaveBeenCalled();
    harness.unmount();
    expect(harness.unsubscribed).toEqual([true]);
  });

  it('resubscribes with backoff after a failure and reports when retries run out', () => {
    const harness = setup();
    const failure = new Error('permission-denied');
    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt += 1) {
      harness.fail(failure);
      expect(harness.subscribe).toHaveBeenCalledTimes(attempt + 1);
      expect(harness.retry).toHaveBeenCalledTimes(attempt + 1);
      jest.advanceTimersByTime(RETRY_DELAYS_MS[attempt] - 1);
      expect(harness.subscribe).toHaveBeenCalledTimes(attempt + 1);
      harness.advance(1);
      expect(harness.subscribe).toHaveBeenCalledTimes(attempt + 2);
      expect(harness.unsubscribed[attempt]).toBe(true);
    }
    harness.fail(failure);
    expect(harness.error).toHaveBeenCalledTimes(1);
    expect(harness.error).toHaveBeenCalledWith(failure);
    expect(harness.subscribe).toHaveBeenCalledTimes(RETRY_DELAYS_MS.length + 1);
    harness.unmount();
    expect(harness.unsubscribed.every(Boolean)).toBe(true);
  });

  it('starts the backoff over once a value arrives', () => {
    const harness = setup();
    harness.fail(new Error('boom'));
    harness.advance(RETRY_DELAYS_MS[0]);
    harness.succeed('ok');
    expect(harness.retry).toHaveBeenCalledTimes(1);
    harness.fail(new Error('boom again'));
    expect(harness.retry).toHaveBeenCalledTimes(2);
    harness.advance(RETRY_DELAYS_MS[0]);
    expect(harness.subscribe).toHaveBeenCalledTimes(3);
    harness.unmount();
  });

  it('cancels a pending retry when the subscription is torn down', () => {
    const harness = setup();
    harness.fail(new Error('boom'));
    harness.unmount();
    harness.advance(RETRY_DELAYS_MS[0] * 10);
    expect(harness.subscribe).toHaveBeenCalledTimes(1);
    expect(harness.error).not.toHaveBeenCalled();
  });

  it('retries when the prepare step fails before the listener is even attached', async () => {
    let rejectPrepare!: (reason: Error) => void;
    const prepare = jest.fn(
      () =>
        new Promise<string>((_, reject) => {
          rejectPrepare = reject;
        }),
    );
    const harness = setup({ prepare });
    expect(harness.subscribe).not.toHaveBeenCalled();
    await ReactTestRenderer.act(async () => {
      rejectPrepare(new Error('network'));
    });
    expect(harness.retry).toHaveBeenCalledTimes(1);
    expect(harness.listeners).toHaveLength(0);
    harness.advance(RETRY_DELAYS_MS[0]);
    expect(prepare).toHaveBeenCalledTimes(2);
    harness.unmount();
  });

  it('reattaches when the retry token changes', () => {
    const harness = setup();
    harness.fail(new Error('boom'));
    harness.fail(new Error('boom'));
    harness.fail(new Error('boom'));
    harness.fail(new Error('boom'));
    harness.fail(new Error('boom'));
    expect(harness.error).toHaveBeenCalledTimes(1);
    expect(harness.subscribe).toHaveBeenCalledTimes(1);
    harness.setToken(1);
    expect(harness.subscribe).toHaveBeenCalledTimes(2);
    expect(harness.unsubscribed[0]).toBe(true);
    harness.succeed('back');
    expect(harness.next).toHaveBeenCalledWith('back');
    harness.unmount();
  });
});
