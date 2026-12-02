import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import { waitForPendingWrites } from '@react-native-firebase/firestore';
import { ToastProvider } from '@/components';
import { SyncBanner } from '@/features/shell/SyncBanner';
import { SyncMonitor } from '@/features/shell/SyncMonitor';
import type { Entry } from '@/models/entry';
import type { Workspace } from '@/models/workspace';
import { trackWrite } from '@/services/firestore/writes';
import { AuthProvider, useAuth } from '@/state/AuthProvider';
import { useWorkspaces, WorkspacesProvider } from '@/state/WorkspacesProvider';
import { ThemeProvider } from '@/theme/ThemeContext';

type AuthContextValue = ReturnType<typeof useAuth>;

const mockUser = { uid: 'uid-1', email: 'test@gmail.com', displayName: 'Tester' };
const mockGetIdToken = jest.fn();
const mockEnsureUserProfile = jest.fn();
const mockObserveWorkspaces = jest.fn();
const mockObserveInvites = jest.fn();
const mockObserveEntries = jest.fn();
const mockObserveUserProfile = jest.fn();
const mockNetInfo = { isConnected: true as boolean | null, isInternetReachable: true as boolean | null };

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@react-native-community/netinfo', () => ({
  useNetInfo: () => mockNetInfo,
}));

jest.mock('@/services/auth', () => ({
  observeAuthUser: (listener: (user: unknown) => void) => {
    listener(mockUser);
    return () => {};
  },
  currentUser: () => ({ getIdToken: mockGetIdToken }),
}));

jest.mock('@/services/firestore/users', () => ({
  observeUserProfile: (...args: unknown[]) => mockObserveUserProfile(...args),
  ensureUserProfile: (...args: unknown[]) => mockEnsureUserProfile(...args),
  updateUserProfile: jest.fn(),
}));

jest.mock('@/services/firestore/workspaces', () => ({
  observeWorkspaces: (...args: unknown[]) => mockObserveWorkspaces(...args),
  observeInvites: (...args: unknown[]) => mockObserveInvites(...args),
}));

jest.mock('@/services/firestore/entries', () => ({
  observeEntries: (...args: unknown[]) => mockObserveEntries(...args),
}));

const workspace: Workspace = {
  id: 'ws-1',
  name: 'home',
  emoji: '🏡',
  currency: 'NPR',
  ownerId: 'uid-1',
  members: [{ uid: 'uid-1', displayName: 'Tester', role: 'owner', joinedAt: new Date(0) }],
  invitedEmails: [],
  stats: { income: 0, expense: 120, balance: -120, entries: 1 },
  createdAt: new Date(0),
};

const entry: Entry = {
  id: 'e-1',
  workspaceId: 'ws-1',
  type: 'expense',
  amount: 120,
  category: 'Food',
  note: 'Momo',
  date: new Date(2026, 10, 20),
  createdBy: 'uid-1',
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

const profile = {
  uid: 'uid-1',
  displayName: 'Tester',
  email: 'test@gmail.com',
  theme: 'system' as const,
  lastWorkspaceId: 'ws-1',
  createdAt: new Date(0),
};

const flush = () =>
  ReactTestRenderer.act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

function texts(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAll(node => node.type === Text).map(node => String(node.props.children));
}

beforeEach(() => {
  mockObserveWorkspaces.mockReset().mockImplementation((_uid, onNext) => {
    onNext([workspace]);
    return () => {};
  });
  mockObserveInvites.mockReset().mockImplementation((_email, onNext) => {
    onNext([]);
    return () => {};
  });
  mockObserveEntries.mockReset().mockImplementation((_id, onNext) => {
    onNext([entry]);
    return () => {};
  });
  mockObserveUserProfile.mockReset().mockImplementation((_uid, onNext) => {
    onNext(profile);
    return () => {};
  });
  mockEnsureUserProfile.mockReset().mockImplementation(() => new Promise(() => {}));
  mockGetIdToken.mockReset();
  mockNetInfo.isConnected = true;
  mockNetInfo.isInternetReachable = true;
});

function renderProviders() {
  let auth!: AuthContextValue;
  let workspaces!: ReturnType<typeof useWorkspaces>;
  function Probe() {
    auth = useAuth();
    workspaces = useWorkspaces();
    return null;
  }
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <AuthProvider>
        <WorkspacesProvider>
          <Probe />
        </WorkspacesProvider>
      </AuthProvider>,
    );
  });
  return { renderer, current: () => ({ auth, workspaces }) };
}

describe('cached data without a network round trip', () => {
  it('loads workspaces and entries from listeners without refreshing the auth token', () => {
    const { renderer, current } = renderProviders();
    expect(current().workspaces.status).toBe('ready');
    expect(current().workspaces.active?.id).toBe('ws-1');
    expect(current().workspaces.entriesStatus).toBe('ready');
    expect(current().workspaces.entries.map(item => item.id)).toEqual(['e-1']);
    expect(current().auth.profile?.displayName).toBe('Tester');
    expect(current().auth.error).toBeNull();
    expect(mockGetIdToken).not.toHaveBeenCalled();
    expect(mockObserveWorkspaces).toHaveBeenCalledTimes(1);
    expect(mockObserveEntries).toHaveBeenCalledWith('ws-1', expect.any(Function), expect.any(Function));
    unmount(renderer);
  });

  it('shows the cached profile even while the profile check is still pending', () => {
    const { renderer, current } = renderProviders();
    expect(mockEnsureUserProfile).toHaveBeenCalledTimes(1);
    expect(current().auth.profile).toEqual(profile);
    unmount(renderer);
  });

  it('does not turn a failed profile check into a visible error', async () => {
    mockEnsureUserProfile.mockRejectedValueOnce({ code: 'firestore/unavailable' });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { renderer, current } = renderProviders();
    await flush();
    expect(current().auth.error).toBeNull();
    expect(current().auth.profile).toEqual(profile);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('firestore/unavailable'));
    warn.mockRestore();
    unmount(renderer);
  });
});

describe('SyncBanner', () => {
  function renderBanner() {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider preference="light">
          <SyncBanner />
        </ThemeProvider>,
      );
    });
    return renderer;
  }

  it('stays hidden while online with nothing to sync', () => {
    const renderer = renderBanner();
    expect(texts(renderer)).toEqual([]);
    unmount(renderer);
  });

  it('announces offline mode', () => {
    mockNetInfo.isConnected = false;
    const renderer = renderBanner();
    expect(texts(renderer)).toEqual([
      'Offline. Changes stay on this phone and sync when you are back online.',
    ]);
    unmount(renderer);
  });

  it('treats a connection without internet as offline', () => {
    mockNetInfo.isInternetReachable = false;
    const renderer = renderBanner();
    expect(texts(renderer)).toEqual([
      'Offline. Changes stay on this phone and sync when you are back online.',
    ]);
    unmount(renderer);
  });

  it('counts in-flight changes while syncing', async () => {
    const renderer = renderBanner();
    const acks: Array<() => void> = [];
    await ReactTestRenderer.act(async () => {
      trackWrite('Entry', new Promise<void>(resolve => acks.push(() => resolve())));
      trackWrite('Entry', new Promise<void>(resolve => acks.push(() => resolve())));
    });
    expect(texts(renderer)).toEqual(['Syncing 2 changes…']);
    await ReactTestRenderer.act(async () => {
      acks[0]();
    });
    expect(texts(renderer)).toEqual(['Syncing 1 change…']);
    await ReactTestRenderer.act(async () => {
      acks[1]();
    });
    expect(texts(renderer)).toEqual([]);
    unmount(renderer);
  });
});

describe('SyncMonitor', () => {
  it('turns a rejected write into a toast and checks for unsynced writes once', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider preference="light">
          <AuthProvider>
            <ToastProvider>
              <SyncMonitor />
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>,
      );
    });
    expect(waitForPendingWrites).toHaveBeenCalledTimes(1);
    expect(texts(renderer)).toEqual([]);
    await ReactTestRenderer.act(async () => {
      trackWrite('Entry', Promise.reject({ code: 'firestore/permission-denied' }));
    });
    expect(texts(renderer)).toEqual(['Entry not saved. You do not have permission to do that.']);
    unmount(renderer);
  });
});
