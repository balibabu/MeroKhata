import { describeToolCall, runTool, toolDeclarations, type ToolContext } from '@/services/ai/tools';
import type { Entry } from '@/models/entry';
import type { Workspace } from '@/models/workspace';

const now = new Date(2026, 11, 3, 19, 40);

const home: Workspace = {
  id: 'ws-home',
  name: 'home',
  emoji: '🏡',
  currency: 'NPR',
  ownerId: 'u1',
  members: [
    { uid: 'u1', displayName: 'Ram', role: 'owner', joinedAt: new Date(0) },
    { uid: 'u2', displayName: 'Sita', role: 'member', joinedAt: new Date(0) },
  ],
  invitedEmails: [],
  stats: { income: 60000, expense: 10050, balance: 49950, entries: 6 },
  createdAt: new Date(2026, 10, 1),
};

const work: Workspace = { ...home, id: 'ws-work', name: 'Work', members: home.members.slice(0, 1) };

function entry(id: string, amount: number, date: Date, by = 'u1', note = ''): Entry {
  return { id, workspaceId: 'ws-home', type: 'expense', amount, category: 'Food', note, date, createdBy: by, createdAt: date, updatedAt: date };
}

const entries = [entry('a', 4200, new Date(2026, 11, 1, 18), 'u1', 'Groceries'), entry('b', 1200, new Date(2026, 11, 2, 19), 'u2', 'Momo')];

const fetchEntries = jest.fn(async (workspaceId: string, from: Date, to: Date) => ({
  entries: entries.filter(item => item.workspaceId === workspaceId && item.date >= from && item.date < to),
  truncated: false,
}));

function context(workspaces: Workspace[] = [home, work]): ToolContext {
  return { now, workspaces, fetchEntries: fetchEntries as unknown as ToolContext['fetchEntries'] };
}

beforeEach(() => {
  fetchEntries.mockClear();
});

describe('tool declarations', () => {
  it('declares two read-only tools with JSON schema parameters', () => {
    expect(toolDeclarations.map(tool => tool.name)).toEqual(['summarize_entries', 'query_entries']);
    expect(toolDeclarations[0].parameters.required).toEqual(['workspaceId', 'from', 'to']);
    expect(toolDeclarations[1].parameters.required).toEqual(['workspaceId']);
  });
});

describe('runTool summarize_entries', () => {
  it('sums the entries of the range and describes the workspace', async () => {
    const result = await runTool(
      { name: 'summarize_entries', args: { workspaceId: 'ws-home', from: '2026-12', to: '2026-12-03' } },
      context(),
    );
    expect(fetchEntries).toHaveBeenCalledWith('ws-home', new Date(2026, 11, 1), new Date(2026, 11, 4));
    expect(result).toMatchObject({
      workspace: { id: 'ws-home', name: 'home', currency: 'NPR', symbol: 'Rs.' },
      scanned: 2,
      truncated: false,
      income: 0,
      expense: 5400,
      byMember: [{ name: 'Ram', expense: 4200 }, { name: 'Sita', expense: 1200 }],
    });
  });

  it('accepts a workspace by name and reports unknown ones helpfully', async () => {
    const byName = await runTool({ name: 'summarize_entries', args: { workspaceId: 'Work', from: '2026-12-01', to: '2026-12-03' } }, context());
    expect(byName).toMatchObject({ workspace: { id: 'ws-work' }, expense: 0 });
    const unknown = await runTool({ name: 'summarize_entries', args: { workspaceId: 'nope', from: '2026-12-01', to: '2026-12-03' } }, context());
    expect(unknown.error).toBe('Unknown workspace. Use one of: home (ws-home), Work (ws-work).');
  });

  it('explains date problems instead of throwing', async () => {
    const missing = await runTool({ name: 'summarize_entries', args: { workspaceId: 'ws-home', from: '2026-12-01' } }, context());
    expect(missing.error).toMatch(/Give both a from and a to date/);
    const reversed = await runTool({ name: 'summarize_entries', args: { workspaceId: 'ws-home', from: '2026-12-05', to: '2026-12-01' } }, context());
    expect(reversed.error).toMatch(/start must come before the end/);
    const words = await runTool({ name: 'summarize_entries', args: { workspaceId: 'ws-home', from: 'yesterday', to: 'today' } }, context());
    expect(words.error).toMatch(/YYYY-MM-DD/);
    expect(fetchEntries).not.toHaveBeenCalled();
  });
});

describe('runTool query_entries', () => {
  it('filters and lists entries newest first with the true match count', async () => {
    const result = await runTool(
      { name: 'query_entries', args: { workspaceId: 'ws-home', from: '2026-12-01', to: '2026-12-31', text: 'mom' } },
      context(),
    );
    expect(result).toMatchObject({ total: 1, returned: 1 });
    expect(result.entries).toEqual([
      { id: 'b', date: '2026-12-02', type: 'expense', amount: 1200, category: 'Food', note: 'Momo', by: 'Sita' },
    ]);
  });

  it('defaults to the whole workspace history up to tonight and clamps the limit', async () => {
    const result = await runTool({ name: 'query_entries', args: { workspaceId: 'ws-home', limit: 999 } }, context());
    const [, from, to] = fetchEntries.mock.calls[0];
    expect([from.getFullYear(), from.getMonth()]).toEqual([2026, 10]);
    expect(to.getDate()).toBe(4);
    expect(to.getHours()).toBe(0);
    expect(result).toMatchObject({ total: 2, returned: 2 });
  });

  it('turns a failed read into an error result', async () => {
    fetchEntries.mockRejectedValueOnce(Object.assign(new Error('permission'), { code: 'firestore/permission-denied' }));
    const result = await runTool({ name: 'query_entries', args: { workspaceId: 'ws-home' } }, context());
    expect(result.error).toMatch(/could not be read/);
  });

  it('reports tools that do not exist', async () => {
    const result = await runTool({ name: 'delete_entries', args: { workspaceId: 'ws-home' } }, context());
    expect(result.error).toBe('There is no tool named delete_entries.');
    expect(fetchEntries).not.toHaveBeenCalled();
  });
});

describe('describeToolCall', () => {
  it('writes a readable label for each kind of call', () => {
    const ctx = context();
    expect(describeToolCall({ name: 'summarize_entries', args: { workspaceId: 'ws-home', from: '2026-11-01', to: '2026-11-30' } }, ctx)).toBe(
      'Summarizing home · 2026-11-01 to 2026-11-30',
    );
    expect(describeToolCall({ name: 'query_entries', args: { workspaceId: 'Work', category: 'Food', text: 'taxi', to: '2026-12-03' } }, ctx)).toBe(
      'Finding Food · taxi in Work · until 2026-12-03',
    );
    expect(describeToolCall({ name: 'query_entries', args: { workspaceId: 'ws-home' } }, ctx)).toBe('Finding entries in home');
    expect(describeToolCall({ name: 'mystery', args: {} }, ctx)).toBe('Running mystery');
  });
});
