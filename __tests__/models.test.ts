import { getInitials } from '@/utils/initials';
import { describeMembers, isOwner, memberName } from '@/utils/members';
import { toEntry, toUserProfile, toWorkspace } from '@/services/firestore/converters';
import { categories, getCategory, getCategories } from '@/data/categories';
import { getCurrency } from '@/data/currencies';
import type { Workspace } from '@/models/workspace';

describe('getInitials', () => {
  it('takes the first letters of the first two words', () => {
    expect(getInitials('Alex Kim', 'alex@example.com')).toBe('AK');
    expect(getInitials('  Bali   Babu Sharma ', '')).toBe('BB');
  });

  it('falls back to the first letters of a single word or the email', () => {
    expect(getInitials('Alex', 'alex@example.com')).toBe('AL');
    expect(getInitials('', 'tester@gmail.com')).toBe('TE');
    expect(getInitials('', '')).toBe('?');
  });
});

describe('members', () => {
  const workspace: Workspace = {
    id: 'ws',
    name: 'Household',
    emoji: '🏡',
    currency: 'NPR',
    ownerId: 'u1',
    members: [
      { uid: 'u1', displayName: 'Alex', role: 'owner', joinedAt: new Date() },
      { uid: 'u2', displayName: 'Sam', role: 'member', joinedAt: new Date() },
      { uid: 'u3', displayName: 'Jo', role: 'member', joinedAt: new Date() },
    ],
    invitedEmails: [],
    stats: { income: 0, expense: 0, balance: 0, entries: 0 },
    createdAt: new Date(),
  };

  it('describes member counts', () => {
    expect(describeMembers({ ...workspace, members: [workspace.members[0]] })).toBe('Only you');
    expect(describeMembers(workspace)).toBe('3 members');
    expect(describeMembers({ ...workspace, invitedEmails: ['x@y.z'] })).toBe('3 members · invited');
  });

  it('identifies owners and names', () => {
    expect(isOwner(workspace, 'u1')).toBe(true);
    expect(isOwner(workspace, 'u2')).toBe(false);
    expect(memberName(workspace, 'u2')).toBe('Sam');
    expect(memberName(workspace, 'zz')).toBeNull();
  });
});

describe('categories', () => {
  it('lists categories per type', () => {
    expect(getCategories('income').every(category => category.type === 'income')).toBe(true);
    expect(getCategories('expense').every(category => category.type === 'expense')).toBe(true);
    expect(categories.length).toBe(getCategories('income').length + getCategories('expense').length);
  });

  it('falls back to Other for unknown keys', () => {
    expect(getCategory('DoesNotExist', 'expense').key).toBe('Other');
    expect(getCategory('Salary', 'income').emoji).toBe('💼');
  });
});

describe('currencies', () => {
  it('resolves known codes and falls back to the default', () => {
    expect(getCurrency('USD').symbol).toBe('$');
    expect(getCurrency('NPR').grouping).toBe('lakh');
    expect(getCurrency(undefined).code).toBe('NPR');
    expect(getCurrency('ZZZ').code).toBe('NPR');
  });
});

describe('converters', () => {
  it('converts raw workspace documents', () => {
    const raw = {
      name: 'Side project',
      emoji: '🚀',
      currency: 'USD',
      ownerId: 'u1',
      members: { u1: { displayName: 'Alex', role: 'owner' }, u2: { displayName: 'Sam' } },
      memberUids: ['u1', 'u2'],
      invitedEmails: ['jo@example.com'],
      stats: { income: 500, expense: 120 },
      createdAt: { toDate: () => new Date(2026, 0, 2) },
    };
    const workspace = toWorkspace('ws1', raw);
    expect(workspace.name).toBe('Side project');
    expect(workspace.currency).toBe('USD');
    expect(workspace.members.map(member => member.role)).toEqual(['owner', 'member']);
    expect(workspace.stats).toEqual({ income: 500, expense: 120, balance: 380, entries: 0 });
    expect(workspace.invitedEmails).toEqual(['jo@example.com']);
    expect(workspace.createdAt.getFullYear()).toBe(2026);
  });

  it('applies defaults to sparse documents', () => {
    const workspace = toWorkspace('ws2', {});
    expect(workspace.name).toBe('Workspace');
    expect(workspace.currency).toBe('NPR');
    expect(workspace.members).toEqual([]);
    expect(workspace.stats.balance).toBe(0);
  });

  it('converts raw entry documents', () => {
    const date = new Date(2026, 10, 15, 12);
    const entry = toEntry('e1', 'ws1', {
      type: 'income',
      amount: 250.5,
      category: 'Gift',
      note: ' Card ',
      date: { toDate: () => date },
      createdBy: 'u2',
    });
    expect(entry.type).toBe('income');
    expect(entry.amount).toBe(250.5);
    expect(entry.note).toBe(' Card ');
    expect(entry.date).toBe(date);
    expect(entry.createdBy).toBe('u2');
    expect(toEntry('e2', 'ws1', { type: 'weird' }).type).toBe('expense');
    expect(toEntry('e3', 'ws1', {}).category).toBe('Other');
  });

  it('converts user profiles and validates the theme and the dashboard period', () => {
    const profile = toUserProfile('u1', { displayName: 'Alex', email: 'a@b.c', theme: 'dark' });
    expect(profile.theme).toBe('dark');
    expect(toUserProfile('u1', { theme: 'neon' }).theme).toBe('system');
    expect(toUserProfile('u1', { dashboardPeriod: 'week' }).dashboardPeriod).toBe('week');
    expect(toUserProfile('u1', { dashboardPeriod: 'decade' }).dashboardPeriod).toBe('month');
    expect(toUserProfile('u1', {}).dashboardPeriod).toBe('month');
    expect(toUserProfile('u1', {}).lastWorkspaceId).toBeNull();
  });
});
