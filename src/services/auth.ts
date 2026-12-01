import type { Unsubscribe, User } from '@react-native-firebase/auth';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
} from '@react-native-firebase/auth';
import { deleteUserData } from './firestore/account';

export function observeAuthUser(next: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(getAuth(), next);
}

export function currentUser(): User | null {
  return getAuth().currentUser;
}

function requireUser(): User {
  const user = getAuth().currentUser;
  if (!user) {
    throw new Error('You are not signed in.');
  }
  return user;
}

export async function registerWithEmail(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<User> {
  const credential = await createUserWithEmailAndPassword(
    getAuth(),
    input.email.trim(),
    input.password,
  );
  await updateProfile(credential.user, { displayName: input.displayName.trim() });
  return credential.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(getAuth(), email.trim(), password);
  return credential.user;
}

export async function logout(): Promise<void> {
  await signOut(getAuth());
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getAuth(), email.trim());
}

export async function reauthenticate(currentPassword: string): Promise<User> {
  const user = requireUser();
  if (!user.email) {
    throw new Error('This account has no email address.');
  }
  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, currentPassword),
  );
  return user;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await reauthenticate(currentPassword);
  await updatePassword(user, newPassword);
}

export async function updateDisplayName(displayName: string): Promise<void> {
  await updateProfile(requireUser(), { displayName: displayName.trim() });
}

export async function deleteAccount(currentPassword: string): Promise<void> {
  const user = await reauthenticate(currentPassword);
  await deleteUserData({ uid: user.uid, email: user.email ?? '' });
  await user.delete();
}
