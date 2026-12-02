import { deleteDoc } from '@react-native-firebase/firestore';
import {
  deleteWorkspace,
  removeInviteWrite,
  removeMemberWrite,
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
      await removeMemberWrite(workspace.id, identity.uid);
    }
  }
  const invitedTo = identity.email
    ? await workspacesWhereInvited(identity.email)
    : [];
  for (const workspace of invitedTo) {
    await removeInviteWrite(workspace.id, identity.email);
  }
  await deleteDoc(userRef(identity.uid));
}
