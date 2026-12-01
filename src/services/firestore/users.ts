import type { User } from '@react-native-firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from '@react-native-firebase/firestore';
import { db } from '@/lib/firebase';
import type { UserProfile } from '@/models/user';
import { toUserProfile, type RawUser } from './converters';

const USERS = 'users';

export function userRef(uid: string) {
  return doc(db(), USERS, uid);
}

export async function ensureUserProfile(user: User, displayName?: string): Promise<void> {
  const ref = userRef(user.uid);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    await setDoc(ref, {
      displayName: displayName || user.displayName || '',
      email: user.email ?? '',
      theme: 'system',
      lastWorkspaceId: null,
      createdAt: serverTimestamp(),
    });
    return;
  }
  if (displayName && snapshot.data()?.displayName !== displayName) {
    await updateDoc(ref, { displayName });
  }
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
  Pick<UserProfile, 'displayName' | 'theme' | 'lastWorkspaceId'>
>;

export async function updateUserProfile(uid: string, patch: UserProfilePatch): Promise<void> {
  await updateDoc(userRef(uid), patch);
}
