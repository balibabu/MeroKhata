import type { User } from '@react-native-firebase/auth';
import { doc, getDoc, getDocFromCache, onSnapshot, serverTimestamp, setDoc, updateDoc } from '@react-native-firebase/firestore';
import { db } from '@/lib/firebase';
import { defaultPeriodKey } from '@/models/period';
import type { UserProfile } from '@/models/user';
import { toUserProfile, type RawUser } from './converters';
import { trackWrite } from './writes';

const USERS = 'users';
const WRITE_LABEL = 'Profile';

export function userRef(uid: string) {
  return doc(db(), USERS, uid);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const ref = userRef(user.uid);
  const cached = await getDocFromCache(ref).catch(() => null);
  if (cached?.exists()) {
    return;
  }
  const fresh = await getDoc(ref);
  if (!fresh.exists()) {
    trackWrite(WRITE_LABEL, setDoc(ref, { ...newProfileData(user), createdAt: serverTimestamp() }));
  }
}

function newProfileData(user: User) {
  return {
    displayName: user.displayName || '',
    email: user.email ?? '',
    theme: 'system',
    dashboardPeriod: defaultPeriodKey,
    lastWorkspaceId: null,
  };
}

export function observeUserProfile(
  uid: string,
  onNext: (profile: UserProfile | null) => void,
  onError?: (error: unknown) => void,
) {
  return onSnapshot(
    userRef(uid),
    snapshot => onNext(snapshot.exists() ? toUserProfile(uid, snapshot.data() as RawUser) : null),
    onError,
  );
}

export type UserProfilePatch = Partial<
  Pick<UserProfile, 'displayName' | 'theme' | 'dashboardPeriod' | 'lastWorkspaceId'>
>;

export function updateUserProfile(uid: string, patch: UserProfilePatch): void {
  trackWrite(WRITE_LABEL, updateDoc(userRef(uid), patch));
}
