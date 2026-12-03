import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@react-native-firebase/auth';
import type { UserProfile } from '@/models/user';
import { describeError, getErrorCode } from '@/lib/errors';
import { observeAuthUser } from '@/services/auth';
import { ensureUserProfile, observeUserProfile } from '@/services/firestore/users';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';
export type ProfileStatus = 'loading' | 'ready' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  profileStatus: ProfileStatus;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue>({
  status: 'loading',
  user: null,
  profile: null,
  profileStatus: 'loading',
  error: null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      observeAuthUser(next => {
        setUser(next);
        setStatus(next ? 'signedIn' : 'signedOut');
        if (!next) {
          setProfile(null);
          setProfileStatus('loading');
          setError(null);
        }
      }),
    [],
  );

  useEffect(() => {
    if (!user) {
      return;
    }
    let active = true;
    setProfile(null);
    setProfileStatus('loading');
    const unsubscribe = observeUserProfile(
      user.uid,
      next => {
        if (active) {
          setProfile(next);
          setProfileStatus('ready');
        }
      },
      err => {
        if (active) {
          setError(describeError(err));
          setProfileStatus('error');
        }
      },
    );
    ensureUserProfile(user).catch(err => {
      console.warn(`[auth] profile check skipped: ${getErrorCode(err) ?? 'unknown'}`);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

  return (
    <AuthContext.Provider value={{ status, user, profile, profileStatus, error }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
