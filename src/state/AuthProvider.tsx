import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Unsubscribe, User } from '@react-native-firebase/auth';
import type { UserProfile } from '@/models/user';
import { describeError } from '@/lib/errors';
import { observeAuthUser } from '@/services/auth';
import { ensureUserProfile, observeUserProfile } from '@/services/firestore/users';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue>({
  status: 'loading',
  user: null,
  profile: null,
  error: null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      observeAuthUser(next => {
        setUser(next);
        setStatus(next ? 'signedIn' : 'signedOut');
        if (!next) {
          setProfile(null);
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
    let unsubscribe: Unsubscribe | undefined;
    setProfile(null);
    ensureUserProfile(user)
      .then(() => {
        if (!active) {
          return;
        }
        unsubscribe = observeUserProfile(
          user.uid,
          next => active && setProfile(next),
          err => active && setError(describeError(err)),
        );
      })
      .catch(err => {
        if (active) {
          setError(describeError(err));
        }
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [user]);

  return (
    <AuthContext.Provider value={{ status, user, profile, error }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
