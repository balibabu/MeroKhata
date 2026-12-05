import type { User } from '@react-native-firebase/auth';
import {
  getDoc,
  getDocFromCache,
  getFirestore,
  setDoc,
  updateDoc,
  writeBatch,
} from '@react-native-firebase/firestore';
import type { EntryInput } from '@/models/entry';
import { addEntry } from '@/services/firestore/entries';
import { createWorkspace, renameWorkspace } from '@/services/firestore/workspaces';
import { ensureUserProfile, updateUserProfile } from '@/services/firestore/users';
import {
  formatWriteFailure,
  pendingWrites,
  subscribePendingWrites,
  subscribeWriteFailures,
  trackRestoredWrites,
  trackWrite,
} from '@/services/firestore/writes';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

const input: EntryInput = {
  type: 'expense',
  amount: 120,
  category: 'Food',
  note: 'Momo',
  date: new Date(2026, 10, 20),
};

const user = { uid: 'uid-1', email: 'test@gmail.com', displayName: 'Tester' } as unknown as User;

const missingSnapshot = { exists: () => false, data: () => undefined };

beforeEach(() => {
  (getDoc as jest.Mock).mockReset().mockResolvedValue(missingSnapshot);
  (getDocFromCache as jest.Mock).mockReset().mockRejectedValue({ code: 'firestore/unavailable' });
  (setDoc as jest.Mock).mockReset().mockImplementation(() => Promise.resolve());
  (updateDoc as jest.Mock).mockReset().mockImplementation(() => Promise.resolve());
  (writeBatch(getFirestore()).commit as jest.Mock).mockReset().mockImplementation(() => Promise.resolve());
});

describe('trackWrite', () => {
  it('counts a write as pending until the backend acknowledges it', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribePendingWrites(listener);
    const ack = deferred<undefined>();
    trackWrite('Entry', ack.promise);
    expect(pendingWrites()).toBe(1);
    expect(listener).toHaveBeenNthCalledWith(1, 1);
    ack.resolve(undefined);
    await flush();
    expect(pendingWrites()).toBe(0);
    expect(listener).toHaveBeenLastCalledWith(0);
    unsubscribe();
  });

  it('reports a rejected write once and stops after unsubscribing', async () => {
    const failures = jest.fn();
    const unsubscribe = subscribeWriteFailures(failures);
    const ack = deferred<undefined>();
    trackWrite('Entry', ack.promise);
    ack.reject({ code: 'firestore/permission-denied' });
    await flush();
    expect(pendingWrites()).toBe(0);
    expect(failures).toHaveBeenCalledTimes(1);
    expect(failures).toHaveBeenCalledWith({
      label: 'Entry',
      message: 'You do not have permission to do that.',
    });
    expect(formatWriteFailure({ label: 'Entry', message: 'You do not have permission to do that.' })).toBe(
      'Entry not saved. You do not have permission to do that.',
    );
    unsubscribe();
    trackWrite('Workspace', Promise.reject({ code: 'firestore/unavailable' }));
    await flush();
    expect(failures).toHaveBeenCalledTimes(1);
    expect(pendingWrites()).toBe(0);
  });
});

describe('trackRestoredWrites', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('ignores writes that were already synced when the app started', async () => {
    trackRestoredWrites(Promise.resolve(), 100);
    await Promise.resolve();
    jest.advanceTimersByTime(1000);
    expect(pendingWrites()).toBe(0);
  });

  it('counts unsynced writes restored from a previous session until they sync', async () => {
    const ack = deferred<undefined>();
    trackRestoredWrites(ack.promise, 100);
    jest.advanceTimersByTime(99);
    expect(pendingWrites()).toBe(0);
    jest.advanceTimersByTime(1);
    expect(pendingWrites()).toBe(1);
    ack.resolve(undefined);
    await Promise.resolve();
    expect(pendingWrites()).toBe(0);
  });

  it('stops counting when the restored write is cancelled', async () => {
    const ack = deferred<undefined>();
    trackRestoredWrites(ack.promise, 100);
    jest.advanceTimersByTime(100);
    expect(pendingWrites()).toBe(1);
    ack.reject({ code: 'firestore/cancelled' });
    await Promise.resolve();
    expect(pendingWrites()).toBe(0);
  });

  it('cancels the count when the write settles before the delay elapses', async () => {
    const ack = deferred<undefined>();
    trackRestoredWrites(ack.promise, 100);
    ack.resolve(undefined);
    await Promise.resolve();
    jest.advanceTimersByTime(1000);
    expect(pendingWrites()).toBe(0);
  });
});

describe('local-first writes', () => {
  it('addEntry resolves with the new id before the backend acknowledges', async () => {
    const ack = deferred<undefined>();
    const batch = writeBatch(getFirestore());
    (batch.commit as jest.Mock).mockImplementationOnce(() => ack.promise);
    const id = await addEntry('ws-1', input, 'uid-1');
    expect(id).toBe('doc-id');
    expect(batch.set).toHaveBeenCalledTimes(3);
    expect(batch.update).toHaveBeenCalledTimes(1);
    expect((batch.set as jest.Mock).mock.calls.filter(call => call[2]?.merge).map(call => call[0].id)).toEqual([
      '2026-11-20',
      '2026-11',
    ]);
    expect(pendingWrites()).toBe(1);
    ack.resolve(undefined);
    await flush();
    expect(pendingWrites()).toBe(0);
  });

  it('createWorkspace returns the id while the write is still in flight', async () => {
    const ack = deferred<undefined>();
    (setDoc as jest.Mock).mockImplementationOnce(() => ack.promise);
    const id = await createWorkspace(
      { name: 'Home', emoji: '🏡', currency: 'NPR' },
      { uid: 'uid-1', displayName: 'Tester' },
    );
    expect(id).toBe('doc-id');
    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(pendingWrites()).toBe(1);
    ack.resolve(undefined);
    await flush();
    expect(pendingWrites()).toBe(0);
  });

  it('renameWorkspace and updateUserProfile dispatch without awaiting the ack', async () => {
    const ack = deferred<undefined>();
    (updateDoc as jest.Mock).mockImplementation(() => ack.promise);
    renameWorkspace('ws-1', 'Household');
    updateUserProfile('uid-1', { theme: 'dark' });
    expect(updateDoc).toHaveBeenCalledTimes(2);
    expect(pendingWrites()).toBe(2);
    ack.resolve(undefined);
    await flush();
    expect(pendingWrites()).toBe(0);
  });
});

describe('ensureUserProfile', () => {
  it('trusts the cache and never asks the server about a known profile', async () => {
    (getDocFromCache as jest.Mock).mockResolvedValueOnce({ exists: () => true });
    await ensureUserProfile(user);
    expect(getDocFromCache).toHaveBeenCalledTimes(1);
    expect(getDoc).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
  });

  it('creates the profile only after the server confirms it is missing', async () => {
    const ack = deferred<undefined>();
    (getDocFromCache as jest.Mock).mockRejectedValueOnce({ code: 'firestore/unavailable' });
    (setDoc as jest.Mock).mockImplementationOnce(() => ack.promise);
    await ensureUserProfile(user);
    expect(getDoc).toHaveBeenCalledTimes(1);
    expect(setDoc).toHaveBeenCalledTimes(1);
    expect((setDoc as jest.Mock).mock.calls[0][1]).toMatchObject({
      displayName: 'Tester',
      email: 'test@gmail.com',
      theme: 'system',
      dashboardPeriod: 'month',
      lastWorkspaceId: null,
    });
    expect(pendingWrites()).toBe(1);
    ack.resolve(undefined);
    await flush();
    expect(pendingWrites()).toBe(0);
  });

  it('gives up quietly when offline and the profile is not cached', async () => {
    (getDoc as jest.Mock).mockRejectedValueOnce({ code: 'firestore/unavailable' });
    await expect(ensureUserProfile(user)).rejects.toMatchObject({ code: 'firestore/unavailable' });
    expect(setDoc).not.toHaveBeenCalled();
  });
});
