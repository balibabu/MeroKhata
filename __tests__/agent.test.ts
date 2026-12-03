import { askAssistant, type AssistantContext } from '@/services/ai/agent';
import { AiError, type FunctionCall, type GenerateRequest, type GenerateResult, type GeminiClient } from '@/services/ai/gemini';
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
  stats: { income: 0, expense: 5400, balance: -5400, entries: 2 },
  createdAt: new Date(2026, 10, 1),
};

const entries: Entry[] = [
  { id: 'a', workspaceId: 'ws-home', type: 'expense', amount: 4200, category: 'Food', note: 'Groceries', date: new Date(2026, 11, 1, 18), createdBy: 'u1', createdAt: new Date(2026, 11, 1), updatedAt: new Date(2026, 11, 1) },
  { id: 'b', workspaceId: 'ws-home', type: 'expense', amount: 1200, category: 'Food', note: 'Momo', date: new Date(2026, 11, 2, 19), createdBy: 'u2', createdAt: new Date(2026, 11, 2), updatedAt: new Date(2026, 11, 2) },
];

function context(fetchEntries: AssistantContext['fetchEntries'] = async () => ({ entries, truncated: false })): AssistantContext {
  return { now, workspaces: [home], uid: 'u1', fetchEntries };
}

const text = (answer: string): GenerateResult => ({ parts: [{ text: answer }], text: answer, functionCalls: [], finishReason: 'STOP' });

function call(name: string, args: Record<string, unknown>): GenerateResult {
  const functionCall: FunctionCall = { name, args };
  return { parts: [{ thoughtSignature: 'sig-1', functionCall }], text: '', functionCalls: [functionCall], finishReason: 'STOP' };
}

type Script = Array<GenerateResult | AiError> | ((request: GenerateRequest, index: number) => GenerateResult | AiError);

function scripted(script: Script) {
  const requests: GenerateRequest[] = [];
  const client: GeminiClient = {
    listModels: jest.fn(),
    generate: jest.fn(async (_key: string, request: GenerateRequest) => {
      requests.push(request);
      const next = typeof script === 'function' ? script(request, requests.length) : script[requests.length - 1];
      if (next instanceof AiError) {
        throw next;
      }
      if (!next) {
        throw new Error('No scripted response.');
      }
      return next;
    }),
  };
  return { client, requests };
}

const credential = { key: 'KEY', models: ['gemini-a'] };

describe('askAssistant', () => {
  it('answers directly when no tool is needed, with the ledger context in the prompt', async () => {
    const { client, requests } = scripted([text('You have one workspace.')]);
    await expect(askAssistant({ client, credential, question: 'Hi', history: [], context: context() })).resolves.toBe('You have one workspace.');
    expect(requests).toHaveLength(1);
    expect(requests[0].model).toBe('gemini-a');
    expect(requests[0].contents).toEqual([{ role: 'user', parts: [{ text: 'Hi' }] }]);
    expect(requests[0].systemInstruction).toMatch(/Today is Thu, 3 Dec 2026 \(2026-12-03\)/);
    expect(requests[0].systemInstruction).toContain('"ws-home"');
    expect(requests[0].systemInstruction).toContain('Ram (owner), Sita (member)');
    expect(requests[0].tools.map(tool => tool.name)).toEqual(['summarize_entries', 'query_entries']);
  });

  it('runs a tool, echoes the model parts untouched and feeds the result back', async () => {
    const { client, requests } = scripted([
      call('summarize_entries', { workspaceId: 'ws-home', from: '2026-12-01', to: '2026-12-03' }),
      text('You spent Rs. 5,400.'),
    ]);
    const steps: string[] = [];
    await expect(
      askAssistant({
        client,
        credential,
        question: 'How much did I spend?',
        history: [],
        context: context(),
        onStep: event => steps.push(`${event.status}:${event.label}`),
      }),
    ).resolves.toBe('You spent Rs. 5,400.');
    expect(steps).toEqual(['running:Summarizing home · 2026-12-01 to 2026-12-03', 'done:Summarizing home · 2026-12-01 to 2026-12-03']);
    expect(requests[1].contents).toEqual([
      { role: 'user', parts: [{ text: 'How much did I spend?' }] },
      { role: 'model', parts: [{ thoughtSignature: 'sig-1', functionCall: { name: 'summarize_entries', args: { workspaceId: 'ws-home', from: '2026-12-01', to: '2026-12-03' } } }] },
      {
        role: 'user',
        parts: [
          {
            functionResponse: {
              name: 'summarize_entries',
              response: expect.objectContaining({ expense: 5400, count: 2, workspace: expect.objectContaining({ symbol: 'Rs.' }) }),
            },
          },
        ],
      },
    ]);
  });

  it('handles parallel tool calls in order', async () => {
    const both: GenerateResult = {
      ...call('summarize_entries', { workspaceId: 'ws-home', from: '2026-11-01', to: '2026-11-30' }),
      functionCalls: [
        { name: 'summarize_entries', args: { workspaceId: 'ws-home', from: '2026-11-01', to: '2026-11-30' } },
        { name: 'query_entries', args: { workspaceId: 'ws-home', category: 'Food' } },
      ],
      parts: [
        { thoughtSignature: 's1', functionCall: { name: 'summarize_entries', args: { workspaceId: 'ws-home', from: '2026-11-01', to: '2026-11-30' } } },
        { thoughtSignature: 's2', functionCall: { name: 'query_entries', args: { workspaceId: 'ws-home', category: 'Food' } } },
      ],
    };
    const { client, requests } = scripted([both, text('Done.')]);
    const steps: string[] = [];
    await askAssistant({ client, credential, question: 'Compare', history: [], context: context(), onStep: event => steps.push(event.status) });
    expect(steps).toEqual(['running', 'done', 'running', 'done']);
    const responses = requests[1].contents[2].parts.map(part => part.functionResponse?.name);
    expect(responses).toEqual(['summarize_entries', 'query_entries']);
  });

  it('reports unknown tools and failed reads back to the model', async () => {
    const { client, requests } = scripted([call('delete_entries', { workspaceId: 'ws-home' }), text('I cannot delete.')]);
    const steps: string[] = [];
    await expect(
      askAssistant({ client, credential, question: 'Delete everything', history: [], context: context(), onStep: event => steps.push(event.status) }),
    ).resolves.toBe('I cannot delete.');
    expect(steps).toEqual(['running', 'failed']);
    expect(requests[1].contents[2].parts[0].functionResponse?.response).toEqual({ error: 'There is no tool named delete_entries.' });

    const broken = scripted([call('summarize_entries', { workspaceId: 'ws-home', from: '2026-12-01', to: '2026-12-03' }), text('No data.')]);
    const statuses: string[] = [];
    await askAssistant({
      client: broken.client,
      credential,
      question: 'Sum it',
      history: [],
      context: context(async () => {
        throw new Error('offline');
      }),
      onStep: event => statuses.push(event.status),
    });
    expect(statuses).toEqual(['running', 'failed']);
    expect(broken.requests[1].contents[2].parts[0].functionResponse?.response).toEqual({ error: 'The entries could not be read right now. Check your connection and try again.' });
  });

  it('stops after the round limit instead of looping forever', async () => {
    const { client, requests } = scripted(() => call('summarize_entries', { workspaceId: 'ws-home', from: '2026-12-01', to: '2026-12-03' }));
    await expect(
      askAssistant({ client, credential, question: 'Loop', history: [], context: context(), maxRounds: 3 }),
    ).rejects.toMatchObject({ code: 'too_many_steps' });
    expect(requests).toHaveLength(3);
  });

  it('falls back to the next model only when a model is unavailable', async () => {
    const models: string[] = [];
    const { client } = scripted(request => {
      models.push(request.model);
      if (request.model === 'gemini-busy') {
        return new AiError('unavailable', 'busy');
      }
      return text('From the second model.');
    });
    await expect(
      askAssistant({ client, credential: { key: 'KEY', models: ['gemini-busy', 'gemini-calm'] }, question: 'Hi', history: [], context: context() }),
    ).resolves.toBe('From the second model.');
    expect(models).toEqual(['gemini-busy', 'gemini-calm']);

    const limited = scripted(() => new AiError('rate_limited', 'slow down'));
    await expect(
      askAssistant({ client: limited.client, credential: { key: 'KEY', models: ['gemini-a', 'gemini-b'] }, question: 'Hi', history: [], context: context() }),
    ).rejects.toMatchObject({ code: 'rate_limited' });
  });

  it('rejects empty answers and passes aborts through', async () => {
    const empty = scripted([{ parts: [], text: '', functionCalls: [], finishReason: 'MAX_TOKENS' }]);
    await expect(askAssistant({ client: empty.client, credential, question: 'Hi', history: [], context: context() })).rejects.toMatchObject({ code: 'empty' });
    const aborted = scripted(() => new AiError('aborted', 'Stopped.'));
    await expect(askAssistant({ client: aborted.client, credential, question: 'Hi', history: [], context: context() })).rejects.toMatchObject({ code: 'aborted' });
  });

  it('sends the recent question and answer pairs ahead of the new question', async () => {
    const { client, requests } = scripted([text('Sure.')]);
    await askAssistant({
      client,
      credential,
      question: 'And last month?',
      history: [
        { question: 'This month?', answer: 'Rs. 5,400.' },
        { question: 'Older', answer: 'Older answer' },
      ],
      context: context(),
    });
    expect(requests[0].contents).toEqual([
      { role: 'user', parts: [{ text: 'This month?' }] },
      { role: 'model', parts: [{ text: 'Rs. 5,400.' }] },
      { role: 'user', parts: [{ text: 'Older' }] },
      { role: 'model', parts: [{ text: 'Older answer' }] },
      { role: 'user', parts: [{ text: 'And last month?' }] },
    ]);
  });
});
