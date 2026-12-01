import type { Workspace } from '@/models/workspace';

export function memberCount(workspace: Workspace): number {
  return workspace.members.length;
}

export function describeMembers(workspace: Workspace): string {
  const count = memberCount(workspace);
  const base = count === 1 ? 'Only you' : `${count} members`;
  return workspace.invitedEmails.length > 0 ? `${base} · invited` : base;
}

export function isOwner(workspace: Workspace, uid: string): boolean {
  return workspace.ownerId === uid;
}

export function memberName(workspace: Workspace, uid: string): string | null {
  return workspace.members.find(member => member.uid === uid)?.displayName ?? null;
}
