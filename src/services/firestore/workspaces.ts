import type { Unsubscribe } from '@react-native-firebase/firestore';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
import { db } from '@/lib/firebase';
import type { Workspace, WorkspaceInput } from '@/models/workspace';
import { toWorkspace, type RawWorkspace } from './converters';
import { trackWrite } from './writes';

const WORKSPACES = 'workspaces';
const ENTRIES = 'entries';
const BATCH_SIZE = 400;
const WORKSPACE_LABEL = 'Workspace';
const INVITE_LABEL = 'Invitation';

export function workspaceRef(id: string) {
  return doc(db(), WORKSPACES, id);
}

export function entriesRef(id: string) {
  return collection(workspaceRef(id), ENTRIES);
}

export function entryRef(workspaceId: string, entryId: string) {
  return doc(entriesRef(workspaceId), entryId);
}

export function observeWorkspaces(
  uid: string,
  onNext: (workspaces: Workspace[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const q = query(collection(db(), WORKSPACES), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    snapshot => onNext(snapshot.docs.map(d => toWorkspace(d.id, d.data() as RawWorkspace))),
    onError,
  );
}

export function observeInvites(
  email: string,
  onNext: (workspaces: Workspace[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const q = query(collection(db(), WORKSPACES), where('invitedEmails', 'array-contains', email));
  return onSnapshot(
    q,
    snapshot => onNext(snapshot.docs.map(d => toWorkspace(d.id, d.data() as RawWorkspace))),
    onError,
  );
}

export async function createWorkspace(
  input: WorkspaceInput,
  owner: { uid: string; displayName: string },
): Promise<string> {
  const ref = doc(collection(db(), WORKSPACES));
  trackWrite(
    WORKSPACE_LABEL,
    setDoc(ref, {
      name: input.name.trim(),
      emoji: input.emoji,
      currency: input.currency,
      ownerId: owner.uid,
      members: {
        [owner.uid]: { displayName: owner.displayName, role: 'owner', joinedAt: serverTimestamp() },
      },
      memberUids: [owner.uid],
      invitedEmails: [],
      stats: { income: 0, expense: 0, balance: 0, entries: 0 },
      createdAt: serverTimestamp(),
    }),
  );
  return ref.id;
}

export function renameWorkspace(id: string, name: string): void {
  trackWrite(WORKSPACE_LABEL, updateDoc(workspaceRef(id), { name: name.trim() }));
}

export function inviteMember(id: string, email: string): void {
  trackWrite(INVITE_LABEL, updateDoc(workspaceRef(id), { invitedEmails: arrayUnion(email) }));
}

export function removeInvite(id: string, email: string): void {
  trackWrite(INVITE_LABEL, removeInviteWrite(id, email));
}

export function removeInviteWrite(id: string, email: string): Promise<void> {
  return updateDoc(workspaceRef(id), { invitedEmails: arrayRemove(email) });
}

export interface Invitee {
  uid: string;
  displayName: string;
  email: string;
}

export async function acceptInvite(id: string, invitee: Invitee): Promise<boolean> {
  return runTransaction(db(), async transaction => {
    const ref = workspaceRef(id);
    const snapshot = await transaction.get(ref);
    const data = snapshot.data() as RawWorkspace | undefined;
    const invited = data?.invitedEmails ?? [];
    const members = data?.memberUids ?? [];
    if (!invited.includes(invitee.email) || members.includes(invitee.uid)) {
      return false;
    }
    transaction.update(ref, {
      [`members.${invitee.uid}`]: {
        displayName: invitee.displayName,
        role: 'member',
        joinedAt: serverTimestamp(),
      },
      memberUids: arrayUnion(invitee.uid),
      invitedEmails: arrayRemove(invitee.email),
    });
    return true;
  });
}

export function removeMember(id: string, uid: string): void {
  trackWrite(WORKSPACE_LABEL, removeMemberWrite(id, uid));
}

export function removeMemberWrite(id: string, uid: string): Promise<void> {
  return updateDoc(workspaceRef(id), {
    [`members.${uid}`]: deleteField(),
    memberUids: arrayRemove(uid),
  });
}

export async function deleteWorkspaceEntries(id: string): Promise<number> {
  let removed = 0;
  while (true) {
    const snapshot = await getDocs(entriesRef(id));
    if (snapshot.empty) {
      return removed;
    }
    const batch = writeBatch(db());
    snapshot.docs.slice(0, BATCH_SIZE).forEach(docSnapshot => batch.delete(docSnapshot.ref));
    await batch.commit();
    removed += Math.min(snapshot.size, BATCH_SIZE);
    if (snapshot.size < BATCH_SIZE) {
      return removed;
    }
  }
}

export async function deleteWorkspace(id: string): Promise<void> {
  await deleteWorkspaceEntries(id);
  await deleteDoc(workspaceRef(id));
}

export async function workspacesWhereMember(uid: string): Promise<Workspace[]> {
  const snapshot = await getDocs(
    query(collection(db(), WORKSPACES), where('memberUids', 'array-contains', uid)),
  );
  return snapshot.docs.map(d => toWorkspace(d.id, d.data() as RawWorkspace));
}

export async function workspacesWhereInvited(email: string): Promise<Workspace[]> {
  const snapshot = await getDocs(
    query(collection(db(), WORKSPACES), where('invitedEmails', 'array-contains', email)),
  );
  return snapshot.docs.map(d => toWorkspace(d.id, d.data() as RawWorkspace));
}
