import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import type { UserProfile } from '@/models/user';
import { PreferencesProvider, usePreferences } from '@/state/PreferencesProvider';

const mockAuth: { user: { uid: string } | null; profile: UserProfile | null } = {
  user: null,
  profile: null,
};
const mockUpdateUserProfile = jest.fn();

jest.mock('@/state/AuthProvider', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('@/services/firestore/users', () => ({
  updateUserProfile: (...args: unknown[]) => mockUpdateUserProfile(...args),
}));

let prefs!: ReturnType<typeof usePreferences>;

function Probe() {
  prefs = usePreferences();
  return null;
}

function profile(dashboardPeriod: UserProfile['dashboardPeriod']): UserProfile {
  return {
    uid: 'uid-1',
    displayName: 'Tester',
    email: 'test@gmail.com',
    theme: 'system',
    dashboardPeriod,
    lastWorkspaceId: null,
    createdAt: new Date(0),
  };
}

function render() {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <PreferencesProvider>
        <Probe />
      </PreferencesProvider>,
    );
  });
  return renderer;
}

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

beforeEach(() => {
  mockAuth.user = { uid: 'uid-1' };
  mockAuth.profile = null;
  mockUpdateUserProfile.mockReset();
});

describe('PreferencesProvider dashboard period', () => {
  it('starts on Month and records the chosen period on the profile', () => {
    const renderer = render();
    expect(prefs.dashboardPeriod).toBe('month');
    ReactTestRenderer.act(() => {
      prefs.setDashboardPeriod('week');
    });
    expect(prefs.dashboardPeriod).toBe('week');
    expect(mockUpdateUserProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateUserProfile).toHaveBeenCalledWith('uid-1', { dashboardPeriod: 'week' });
    unmount(renderer);
  });

  it('shows the remembered period as soon as the profile arrives', () => {
    mockAuth.profile = profile('year');
    const renderer = render();
    expect(prefs.dashboardPeriod).toBe('year');
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('keeps the choice in the session when nobody is signed in', () => {
    mockAuth.user = null;
    const renderer = render();
    ReactTestRenderer.act(() => {
      prefs.setDashboardPeriod('all');
    });
    expect(prefs.dashboardPeriod).toBe('all');
    expect(mockUpdateUserProfile).not.toHaveBeenCalled();
    unmount(renderer);
  });
});
