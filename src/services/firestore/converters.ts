import type { Entry, EntryType } from '@/models/entry';
import { defaultPeriodKey, isPeriodKey } from '@/models/period';
import type { Member, Workspace, WorkspaceStats } from '@/models/workspace';
import type { UserProfile } from '@/models/user';
import type { ThemePreference } from '@/theme/theme';
import { defaultCurrency } from '@/data/currencies';

interface RawTimestamp {
  toDate(): Date;
}

type RawDate = RawTimestamp | Date | number;

export interface RawMember {
  displayName?: string;
  role?: string;
  joinedAt?: RawDate;
}

export interface RawStats {
  income?: number;
  expense?: number;
  balance?: number;
  entries?: number;
}

export interface RawWorkspace {
  name?: string;
  emoji?: string;
  currency?: string;
  ownerId?: string;
  members?: Record<string, RawMember>;
  memberUids?: string[];
  invitedEmails?: string[];
  stats?: RawStats;
  createdAt?: RawDate;
}

export interface RawEntry {
  type?: string;
  amount?: number;
  category?: string;
  note?: string;
  date?: RawDate;
  createdBy?: string;
  createdAt?: RawDate;
  updatedAt?: RawDate;
}

export interface RawUser {
  displayName?: string;
  email?: string;
  theme?: string;
  dashboardPeriod?: string;
  lastWorkspaceId?: string | null;
  createdAt?: RawDate;
}

export function toDate(value: RawDate | null | undefined, fallback: Date = new Date()): Date {
  if (value === null || value === undefined) {
    return fallback;
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'number') {
    return new Date(value);
  }
  if (typeof value.toDate === 'function') {
    return value.toDate();
  }
  return fallback;
}

export function toNumber(value: number | undefined, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function emptyStats(): WorkspaceStats {
  return { income: 0, expense: 0, balance: 0, entries: 0 };
}

export function toMembers(raw: Record<string, RawMember> | undefined): Member[] {
  if (!raw) {
    return [];
  }
  return Object.entries(raw).map(([uid, member]) => ({
    uid,
    displayName: member.displayName ?? 'Member',
    role: member.role === 'owner' ? 'owner' : 'member',
    joinedAt: toDate(member.joinedAt),
  }));
}

export function toWorkspace(id: string, raw: RawWorkspace): Workspace {
  const stats = raw.stats;
  const income = toNumber(stats?.income);
  const expense = toNumber(stats?.expense);
  return {
    id,
    name: raw.name ?? 'Workspace',
    emoji: raw.emoji ?? '🏠',
    currency: (raw.currency as Workspace['currency']) ?? defaultCurrency,
    ownerId: raw.ownerId ?? '',
    members: toMembers(raw.members),
    invitedEmails: raw.invitedEmails ?? [],
    stats: {
      income,
      expense,
      balance: stats?.balance === undefined ? income - expense : toNumber(stats.balance),
      entries: toNumber(stats?.entries),
    },
    createdAt: toDate(raw.createdAt),
  };
}

export function toEntry(id: string, workspaceId: string, raw: RawEntry): Entry {
  const now = new Date();
  return {
    id,
    workspaceId,
    type: raw.type === 'income' ? 'income' : 'expense',
    amount: toNumber(raw.amount),
    category: raw.category ?? 'Other',
    note: raw.note ?? '',
    date: toDate(raw.date, now),
    createdBy: raw.createdBy ?? '',
    createdAt: toDate(raw.createdAt, now),
    updatedAt: toDate(raw.updatedAt, now),
  };
}

export function toUserProfile(uid: string, raw: RawUser): UserProfile {
  const themePreferences: ThemePreference[] = ['system', 'light', 'dark'];
  return {
    uid,
    displayName: raw.displayName ?? '',
    email: raw.email ?? '',
    theme: themePreferences.includes(raw.theme as ThemePreference)
      ? (raw.theme as ThemePreference)
      : 'system',
    dashboardPeriod: isPeriodKey(raw.dashboardPeriod) ? raw.dashboardPeriod : defaultPeriodKey,
    lastWorkspaceId: raw.lastWorkspaceId ?? null,
    createdAt: toDate(raw.createdAt),
  };
}

export function isEntryType(value: unknown): value is EntryType {
  return value === 'income' || value === 'expense';
}
