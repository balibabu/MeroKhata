import { getCurrency } from '@/data/currencies';
import { dayKey, formatLongDate } from '@/lib/dates';
import { round2 } from '@/lib/money';
import type { Workspace } from '@/models/workspace';

export interface PromptContext {
  now: Date;
  workspaces: Workspace[];
  uid: string;
}

function workspaceLine(workspace: Workspace, uid: string): string {
  const currency = getCurrency(workspace.currency);
  const me = workspace.members.find(member => member.uid === uid);
  const members = workspace.members.map(member => `${member.displayName} (${member.role})`).join(', ');
  const stats = workspace.stats;
  return [
    `- id "${workspace.id}": name "${workspace.name}", currency ${currency.code} (symbol ${currency.symbol}),`,
    `the user is ${me?.role ?? 'a member'}, members: ${members}, created ${dayKey(workspace.createdAt)},`,
    `lifetime totals: income ${round2(stats.income)}, expense ${round2(stats.expense)}, ${stats.entries} entries.`,
  ].join(' ');
}

export function systemInstruction(context: PromptContext): string {
  const workspaces = context.workspaces.length
    ? context.workspaces.map(workspace => workspaceLine(workspace, context.uid)).join('\n')
    : '- none yet';
  return [
    'You are the assistant inside MeroKhata, a shared income and expense ledger. The user asks questions about their entries; you answer by calling tools and reading their results.',
    '',
    `Today is ${formatLongDate(context.now)} (${dayKey(context.now)}), timezone Asia/Katmandu. Tool dates are local calendar dates written as YYYY-MM-DD.`,
    '',
    'Workspaces the user belongs to:',
    workspaces,
    '',
    'Rules:',
    '1. Every number in an answer must come from a tool result. Never estimate, add, subtract or average anything yourself; call a tool instead.',
    '2. Use summarize_entries for totals, averages, comparisons and "most / least" questions, and query_entries to list or find specific entries. You may call a tool several times in one turn, for example once per period being compared.',
    '3. Resolve "this week", "last month", "this year" and similar phrases from today\'s date before calling a tool.',
    '4. If a tool returns an error, say so in one sentence and suggest a question that would work.',
    '5. Keep answers short: one to three sentences, or up to five bullets. Plain text only: no headings, no tables. Start bullets with "• ". Bold at most one key figure with **double asterisks**. Write money with the workspace symbol, for example Rs. 1,250.',
    '6. Answer in the language the user wrote in.',
    '7. Call people by their names. Never mention ids, emails or anything technical.',
    '',
  ].join('\n');
}
