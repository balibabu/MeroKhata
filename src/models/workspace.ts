import type { CurrencyCode } from '../data/currencies';

export type MemberRole = 'owner' | 'member';

export interface Member {
  uid: string;
  displayName: string;
  role: MemberRole;
  joinedAt: Date;
}

export interface WorkspaceStats {
  income: number;
  expense: number;
  balance: number;
  entries: number;
}

export interface Workspace {
  id: string;
  name: string;
  emoji: string;
  currency: CurrencyCode;
  ownerId: string;
  members: Member[];
  invitedEmails: string[];
  stats: WorkspaceStats;
  createdAt: Date;
}

export type WorkspaceInput = Pick<Workspace, 'name' | 'emoji' | 'currency'>;
