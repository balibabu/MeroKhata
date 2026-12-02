import type { Workspace } from '@/models/workspace';

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function describeWorkspaceDeletion(workspace: Workspace): string {
  const entries =
    workspace.stats.entries === 0 ? 'all of its entries' : `its ${plural(workspace.stats.entries, 'entry', 'entries')}`;
  const others = workspace.members.length - 1;
  const members =
    others > 0 ? ` Its ${plural(others, 'other member', 'other members')} will lose access.` : '';
  return `${workspace.name} and ${entries} will be permanently deleted.${members} Enter your password to confirm.`;
}
