import { collection, doc } from '@react-native-firebase/firestore';
import { db } from '@/lib/firebase';

const WORKSPACES = 'workspaces';

export function workspacesCollection() {
  return collection(db(), WORKSPACES);
}

export function workspaceRef(id: string) {
  return doc(workspacesCollection(), id);
}

export function entriesRef(workspaceId: string) {
  return collection(workspaceRef(workspaceId), 'entries');
}

export function entryRef(workspaceId: string, entryId: string) {
  return doc(entriesRef(workspaceId), entryId);
}
