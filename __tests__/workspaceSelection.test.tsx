import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import type { UserProfile } from '@/models/user';
import type { Workspace } from '@/models/workspace';
import { AuthProvider, useAuth } from '@/state/AuthProvider';
import { useWorkspaces, WorkspacesProvider } from '@/state/WorkspacesProvider';

type AuthContextValue = ReturnType<typeof useAuth>;
type WorkspacesContextValue = ReturnType<typeof useWorkspaces>;

const mockUser = { uid: 'uid-1', email: 'test@gmail.com', displayName: 'Tester' };
const mockObserveAuthUser = jest.fn();
const mockEnsureUserProfile = jest.fn();
const mockObserveUserProfile = jest.fn();
const mockUpdateUserProfile = jest.fn();
const mockObserveWorkspaces = jest.fn();
const mockObserveInvites = jest.fn();

jest.mock('@/services/auth', () => ({
  observeAuthUser: (...args: unknown[]) => mockObserveAuthUser(...args),
}));

jest.mock('@/services/firestore/users', () => ({
  observeUserProfile: (...args: unknown[]) => mockObserveUserProfile(...args),
  ensureUserProfile: (...args: unknown[]) => mockEnsureUserProfile(...args),
  updateUserProfile: (...args: unknown[]) => mockUpdateUserProfile(...args),
}));

jest.mock('@/services/firestore/workspaces', () => ({
  observeWorkspaces: (...args: unknown[]) => mockObserveWorkspaces(...args),
  observeInvites: (...args: unknown[]) => mockObserveInvites(...args),
}));

interface Sink<T> {
  next: (value: T) => void;
  error: (err: unknown) => void;
}

let authSink: Sink<typeof mockUser | null>;
let profileSink: Sink<UserProfile | null>;
let workspacesSink: Sink<Workspace[]>;

function workspace(id: string, name: string): Workspace {
  return {
    id,
    name,
    emoji: '🏡',
    currency: 'NPR',
    ownerId: 'uid-1',
    members: [{ uid: 'uid-1', displayName: 'Tester', role: 'owner', joinedAt: new Date(0) }],
    invitedEmails: [],
    stats: { income: 0, expense: 0, balance: 0, entries: 0 },
    createdAt: new Date(0),
  };
}

function profile(lastWorkspaceId: string | null): UserProfile {
  return {
    uid: 'uid-1',
    displayName: 'Tester',
    email: 'test@gmail.com',
    theme: 'system',
    dashboardPeriod: 'month',
    lastWorkspaceId,
    createdAt: new Date(0),
  };
}

const home = workspace('home', 'home');
const shop = workspace('shop', 'shop');

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

function renderProviders() {
  let auth!: AuthContextValue;
  let workspaces!: WorkspacesContextValue;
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

function emitWorkspaces(list: Workspace[]) {
  ReactTestRenderer.act(() => {
    workspacesSink.next(list);
  });
}

function emitProfile(next: UserProfile | null) {
  ReactTestRenderer.act(() => {
    profileSink.next(next);
  });
}

function signIn(next: typeof mockUser | null) {
  ReactTestRenderer.act(() => {
    authSink.next(next);
  });
}

beforeEach(() => {
  mockObserveAuthUser.mockReset().mockImplementation((next: (user: typeof mockUser | null) => void) => {
    authSink = { next, error: () => {} };
    next(mockUser);
    return () => {};
  });
  mockEnsureUserProfile.mockReset().mockImplementation(() => new Promise(() => {}));
  mockObserveInvites.mockReset().mockImplementation((_email: string, onNext: (invites: Workspace[]) => void) => {
    onNext([]);
    return () => {};
  });
  mockObserveUserProfile.mockReset().mockImplementation(
    (_uid: string, onNext: (profile: UserProfile | null) => void, onError?: (err: unknown) => void) => {
      profileSink = { next: onNext, error: onError ?? (() => {}) };
      return () => {};
    },
  );
  mockObserveWorkspaces.mockReset().mockImplementation((_uid: string, onNext: (list: Workspace[]) => void) => {
    workspacesSink = { next: onNext, error: () => {} };
    return () => {};
  });
  mockUpdateUserProfile.mockReset();
});

describe('remembering the last workspace', () => {
  it('opens the remembered workspace when the workspaces snapshot lands first', () => {
    const { renderer, current } = renderProviders();
    emitWorkspaces([home, shop]);
    emitProfile(profile('shop'));
    expect(current().workspaces.active?.id).toBe('shop');
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('opens the remembered workspace when the profile snapshot lands first', () => {
    const { renderer, current } = renderProviders();
    emitProfile(profile('shop'));
    emitWorkspaces([home, shop]);
    expect(current().workspaces.active?.id).toBe('shop');
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('keeps the first workspace back until the profile has arrived', () => {
    const { renderer, current } = renderProviders();
    expect(current().workspaces.resolving).toBe(true);
    emitWorkspaces([home, shop]);
    expect(current().workspaces.active).toBeNull();
    expect(current().workspaces.resolving).toBe(true);
    emitProfile(profile('shop'));
    expect(current().workspaces.active?.id).toBe('shop');
    expect(current().workspaces.resolving).toBe(false);
    unmount(renderer);
  });

  it('records a workspace the user picks', () => {
    const { renderer, current } = renderProviders();
    emitProfile(profile('home'));
    emitWorkspaces([home, shop]);
    ReactTestRenderer.act(() => {
      current().workspaces.selectWorkspace('shop');
    });
    expect(current().workspaces.active?.id).toBe('shop');
    expect(mockUpdateUserProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateUserProfile).toHaveBeenCalledWith('uid-1', { lastWorkspaceId: 'shop' });
    unmount(renderer);
  });

  it('records a pick made before the profile has arrived once it does', () => {
    const { renderer, current } = renderProviders();
    emitWorkspaces([home, shop]);
    ReactTestRenderer.act(() => {
      current().workspaces.selectWorkspace('shop');
    });
    expect(current().workspaces.active?.id).toBe('shop');
    expect(current().workspaces.resolving).toBe(false);
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    emitProfile(profile('home'));
    expect(current().workspaces.active?.id).toBe('shop');
    expect(mockUpdateUserProfile).toHaveBeenCalledWith('uid-1', { lastWorkspaceId: 'shop' });
    unmount(renderer);
  });

  it('moves on from a remembered workspace the user no longer belongs to', () => {
    const { renderer, current } = renderProviders();
    emitProfile(profile('deleted'));
    emitWorkspaces([home, shop]);
    expect(current().workspaces.active?.id).toBe('home');
    expect(mockUpdateUserProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateUserProfile).toHaveBeenCalledWith('uid-1', { lastWorkspaceId: 'home' });
    unmount(renderer);
  });

  it('falls back to the first workspace when the profile fails to load, without recording it', () => {
    const { renderer, current } = renderProviders();
    emitWorkspaces([home, shop]);
    ReactTestRenderer.act(() => {
      profileSink.error({ code: 'firestore/permission-denied' });
    });
    expect(current().workspaces.active?.id).toBe('home');
    expect(current().workspaces.resolving).toBe(false);
    expect(current().auth.profileStatus).toBe('error');
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('waits for the profile document to exist before recording anything', () => {
    const { renderer, current } = renderProviders();
    emitProfile(null);
    emitWorkspaces([home, shop]);
    expect(current().auth.profileStatus).toBe('ready');
    expect(current().workspaces.active?.id).toBe('home');
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    emitProfile(profile(null));
    expect(current().workspaces.active?.id).toBe('home');
    expect(mockUpdateUserProfile).toHaveBeenCalledWith('uid-1', { lastWorkspaceId: 'home' });
    unmount(renderer);
  });

  it('is not stuck resolving an account without workspaces', () => {
    const { renderer, current } = renderProviders();
    emitProfile(profile(null));
    emitWorkspaces([]);
    expect(current().workspaces.active).toBeNull();
    expect(current().workspaces.resolving).toBe(false);
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('does not carry a pick over to the next account on the phone', () => {
    const { renderer, current } = renderProviders();
    emitProfile(profile('home'));
    emitWorkspaces([home, shop]);
    ReactTestRenderer.act(() => {
      current().workspaces.selectWorkspace('shop');
    });
    signIn(null);
    emitWorkspaces([]);
    expect(current().workspaces.active).toBeNull();
    expect(current().auth.profileStatus).toBe('loading');
    signIn({ uid: 'uid-2', email: 'other@gmail.com', displayName: 'Other' });
    emitWorkspaces([home]);
    expect(current().workspaces.active).toBeNull();
    expect(current().workspaces.resolving).toBe(true);
    emitProfile({ ...profile('home'), uid: 'uid-2', email: 'other@gmail.com' });
    expect(current().workspaces.active?.id).toBe('home');
    expect(mockUpdateUserProfile).toHaveBeenCalledTimes(1);
    unmount(renderer);
  });
});
