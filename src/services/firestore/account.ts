import { deleteDoc } from '@react-native-firebase/firestore';
import {
  deleteWorkspace,
  removeMember,
  removeInvite,
  workspacesWhereInvited,
  workspacesWhereMember,
} from './workspaces';
import { userRef } from './users';

export async function deleteUserData(identity: { uid: string; email: string }): Promise<void> {
  const memberOf = await workspacesWhereMember(identity.uid);
  for (const workspace of memberOf) {
    if (workspace.ownerId === identity.uid) {
      await deleteWorkspace(workspace.id);
    } else {
      await removeMember(workspace.id, identity.uid);
    }
  }
  const invitedTo = identity.email
    ? await workspacesWhereInvited(identity.email)
    : [];
  for (const workspace of invitedTo) {
    await removeInvite(workspace.id, identity.email);
  }
  await deleteDoc(userRef(identity.uid));
}
