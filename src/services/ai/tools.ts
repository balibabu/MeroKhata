import { getCurrency } from '@/data/currencies';
import { endOfDay, startOfDay } from '@/lib/dates';
import { getErrorCode } from '@/lib/errors';
import type { EntryType } from '@/models/entry';
import type { Workspace } from '@/models/workspace';
import type { fetchEntriesInRange } from '@/services/firestore/entryQueries';
import { selectEntries, summarizeRange, toEntryFacts, type MemberRefs } from '@/utils/entryInsights';
import type { FunctionCall, FunctionDeclaration } from './gemini';
import { resolveRange } from './ranges';

export interface ToolContext {
  now: Date;
  workspaces: Workspace[];
  fetchEntries: typeof fetchEntriesInRange;
}

export type ToolResult = Record<string, unknown>;

const DATE_HINT = 'Dates must be YYYY-MM-DD (YYYY-MM for a month, YYYY for a year) and the start must come before the end.';

const workspaceProperty = {
  type: 'string',
  description: 'Workspace id exactly as given in the context.',
};

const dateProperty = {
  type: 'string',
  description: 'Calendar date as YYYY-MM-DD. YYYY-MM means the whole month, YYYY the whole year.',
};

export const toolDeclarations: FunctionDeclaration[] = [
  {
    name: 'summarize_entries',
    description:
      'Totals and breakdowns (by category, member, month, day, weekday, largest expenses) of the entries in one workspace over a date range. Use it for any sum, average, comparison or "most / least" question.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: workspaceProperty,
        from: { ...dateProperty, description: `${dateProperty.description} Inclusive.` },
        to: { ...dateProperty, description: `${dateProperty.description} Inclusive.` },
      },
      required: ['workspaceId', 'from', 'to'],
    },
  },
  {
    name: 'query_entries',
    description:
      'Lists individual entries of one workspace, newest first, with optional filters. Use it when the user asks what was bought, when, by whom, or wants specific entries found.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: workspaceProperty,
        from: dateProperty,
        to: dateProperty,
        type: { type: 'string', enum: ['income', 'expense'] },
        category: { type: 'string', description: 'Category key or label, for example Food, Transport, Bills.' },
        text: { type: 'string', description: 'Case-insensitive search over notes and categories.' },
        limit: { type: 'integer', description: 'How many entries to return, at most 50. Defaults to 20.' },
      },
      required: ['workspaceId'],
    },
  },
];

function findWorkspace(context: ToolContext, reference: unknown): Workspace | null {
  if (typeof reference !== 'string') {
    return null;
  }
  const exact = reference.trim();
  const needle = exact.toLowerCase();
  return (
    context.workspaces.find(workspace => workspace.id === exact) ??
    context.workspaces.find(workspace => workspace.name.toLowerCase() === needle) ??
    null
  );
}

function unknownWorkspace(context: ToolContext): ToolResult {
  const options = context.workspaces.map(workspace => `${workspace.name} (${workspace.id})`).join(', ');
  return { error: `Unknown workspace. Use one of: ${options}.` };
}

function memberRefs(workspace: Workspace): MemberRefs {
  return Object.fromEntries(
    workspace.members.map(member => [member.uid, { name: member.displayName, role: member.role }]),
  );
}

function workspaceFacts(workspace: Workspace): Record<string, string> {
  const currency = getCurrency(workspace.currency);
  return { id: workspace.id, name: workspace.name, currency: currency.code, symbol: currency.symbol };
}

async function summarizeEntries(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
  const workspace = findWorkspace(context, args.workspaceId);
  if (!workspace) {
    return unknownWorkspace(context);
  }
  if (args.from === undefined || args.to === undefined) {
    return { error: `Give both a from and a to date. ${DATE_HINT}` };
  }
  const range = resolveRange(args.from, args.to, { from: workspace.createdAt, to: endOfDay(context.now) });
  if (!range) {
    return { error: DATE_HINT };
  }
  const { entries, truncated } = await context.fetchEntries(workspace.id, range.from, range.to);
  const members = memberRefs(workspace);
  return {
    workspace: workspaceFacts(workspace),
    scanned: entries.length,
    truncated,
    ...summarizeRange(entries, range, members),
  };
}

async function queryEntries(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
  const workspace = findWorkspace(context, args.workspaceId);
  if (!workspace) {
    return unknownWorkspace(context);
  }
  const range = resolveRange(args.from, args.to, {
    from: startOfDay(workspace.createdAt),
    to: endOfDay(context.now),
  });
  if (!range) {
    return { error: DATE_HINT };
  }
  const type: EntryType | undefined = args.type === 'income' || args.type === 'expense' ? args.type : undefined;
  const text = typeof args.text === 'string' ? args.text : undefined;
  const category = typeof args.category === 'string' ? args.category : undefined;
  const limit = typeof args.limit === 'number' ? args.limit : undefined;
  const { entries, truncated } = await context.fetchEntries(workspace.id, range.from, range.to);
  const members = memberRefs(workspace);
  const selection = selectEntries(entries, { type, category, text, limit });
  return {
    workspace: workspaceFacts(workspace),
    scanned: entries.length,
    truncated,
    total: selection.total,
    returned: selection.entries.length,
    entries: selection.entries.map(entry => toEntryFacts(entry, members)),
  };
}

export async function runTool(call: FunctionCall, context: ToolContext): Promise<ToolResult> {
  const args = call.args ?? {};
  try {
    if (call.name === 'summarize_entries') {
      return await summarizeEntries(args, context);
    }
    if (call.name === 'query_entries') {
      return await queryEntries(args, context);
    }
  } catch (error) {
    console.warn(`[ai] tool ${call.name} failed: ${getErrorCode(error) ?? 'unknown'}`);
    return { error: 'The entries could not be read right now. Check your connection and try again.' };
  }
  return { error: `There is no tool named ${call.name}.` };
}

function workspaceLabel(context: ToolContext, reference: unknown): string {
  const workspace = findWorkspace(context, reference);
  if (workspace) {
    return workspace.name;
  }
  return typeof reference === 'string' && reference.trim() ? reference.trim() : 'workspace';
}

function rangeLabel(args: Record<string, unknown>): string | null {
  const from = typeof args.from === 'string' ? args.from : null;
  const to = typeof args.to === 'string' ? args.to : null;
  if (from && to) {
    return `${from} to ${to}`;
  }
  if (from) {
    return `from ${from}`;
  }
  return to ? `until ${to}` : null;
}

export function describeToolCall(call: FunctionCall, context: ToolContext): string {
  const args = call.args ?? {};
  const workspace = workspaceLabel(context, args.workspaceId);
  const range = rangeLabel(args);
  if (call.name === 'summarize_entries') {
    return `Summarizing ${workspace} · ${range ?? 'all time'}`;
  }
  if (call.name === 'query_entries') {
    const filters = [args.category, args.text, args.type].filter(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    );
    const what = filters.length > 0 ? filters.join(' · ') : 'entries';
    return `Finding ${what} in ${workspace}${range ? ` · ${range}` : ''}`;
  }
  return `Running ${call.name}`;
}
