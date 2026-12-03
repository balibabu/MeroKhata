import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import { AskScreen } from '@/features/ask/AskScreen';
import { applyStep, toHistory, useAskConversation } from '@/features/ask/useAskConversation';
import type { ChatMessage } from '@/features/ask/types';
import { AiError, type GenerateRequest, type GenerateResult } from '@/services/ai/gemini';
import type { AiCredential } from '@/services/ai/credential';
import type { Workspace } from '@/models/workspace';
import { ThemeProvider } from '@/theme/ThemeContext';
import { AiSettingsProvider } from '@/state/AiSettingsProvider';

const mockHome: Workspace = {
  id: 'ws-mockHome',
  name: 'mockHome',
  emoji: '🏡',
  currency: 'NPR',
  ownerId: 'u1',
  members: [{ uid: 'u1', displayName: 'Ram', role: 'owner', joinedAt: new Date(0) }],
  invitedEmails: [],
  stats: { income: 0, expense: 0, balance: 0, entries: 0 },
  createdAt: new Date(2026, 10, 1),
};

const credential: AiCredential = { key: 'KEY', models: ['gemini-a'] };
const mockGenerate = jest.fn();
const mockClient = { listModels: jest.fn(), generate: mockGenerate };

jest.mock('@/services/ai/gemini', () => ({
  ...jest.requireActual('@/services/ai/gemini'),
  createGeminiClient: () => mockClient,
}));

jest.mock('@/services/ai/credential', () => ({
  readAiCredential: async () => credential,
  saveAiCredential: async () => {},
  clearAiCredential: async () => {},
}));

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock('@/state/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'u1', email: 'test@gmail.com' }, profile: null }),
}));

jest.mock('@/state/WorkspacesProvider', () => ({
  useWorkspaces: () => ({ workspaces: [mockHome], active: mockHome }),
}));

jest.mock('@/features/shell/SyncBanner', () => ({
  SyncBanner: () => null,
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const text = (answer: string): GenerateResult => ({ parts: [{ text: answer }], text: answer, functionCalls: [], finishReason: 'STOP' });
const summarizeCall: GenerateResult = {
  parts: [{ thoughtSignature: 'sig', functionCall: { name: 'summarize_entries', args: { workspaceId: 'ws-mockHome', from: '2026-12-01', to: '2026-12-03' } } }],
  text: '',
  functionCalls: [{ name: 'summarize_entries', args: { workspaceId: 'ws-mockHome', from: '2026-12-01', to: '2026-12-03' } }],
  finishReason: 'STOP',
};

type Conversation = ReturnType<typeof useAskConversation>;
let conversation!: Conversation;

function HookHarness({ withCredential = credential }: { withCredential?: AiCredential | null }) {
  conversation = useAskConversation({ workspaces: [mockHome], uid: 'u1', credential: withCredential, client: mockClient });
  return null;
}

async function flush(times = 4) {
  for (let index = 0; index < times; index += 1) {
    await ReactTestRenderer.act(async () => {
      await Promise.resolve();
    });
  }
}

function renderHook(props: { withCredential?: AiCredential | null } = {}) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<HookHarness {...props} />);
  });
  return renderer;
}

function flatten(children: unknown): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(flatten).join('');
  }
  return '';
}

function screenTexts(renderer: ReactTestRenderer.ReactTestRenderer): string[] {
  return renderer.root.findAll(instance => instance.type === Text).map(instance => flatten(instance.props.children).trim());
}

beforeEach(() => {
  mockGenerate.mockReset();
  mockNavigate.mockReset();
  mockGoBack.mockReset();
});

describe('useAskConversation', () => {
  it('appends the question, marks the answer pending and records tool steps', async () => {
    mockGenerate.mockResolvedValueOnce(summarizeCall).mockResolvedValueOnce(text('You spent **Rs. 5,400**.'));
    const renderer = renderHook();
    ReactTestRenderer.act(() => conversation.send('  How much did I spend?  '));
    expect(conversation.messages.map(message => [message.role, message.text, message.pending])).toEqual([
      ['user', 'How much did I spend?', false],
      ['assistant', '', true],
    ]);
    expect(conversation.pending).toBe(true);
    await flush();
    const answer = conversation.messages[1];
    expect(answer).toMatchObject({ text: 'You spent **Rs. 5,400**.', pending: false, error: null });
    expect(answer.steps.map(step => [step.status, step.label])).toEqual([['done', 'Summarizing mockHome · 2026-12-01 to 2026-12-03']]);
    expect(conversation.pending).toBe(false);
    expect(mockGenerate.mock.calls[0][1].contents[0]).toEqual({ role: 'user', parts: [{ text: 'How much did I spend?' }] });
    expect(mockGenerate.mock.calls[0][1].contents[2].parts[0].functionResponse?.name).toBe('summarize_entries');
    expect(mockGenerate).toHaveBeenCalledTimes(2);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('shows the error, and retry re-asks the same question without the failed pair', async () => {
    mockGenerate.mockRejectedValueOnce(new AiError('rate_limited', 'Gemini free limit reached.'));
    const renderer = renderHook();
    ReactTestRenderer.act(() => conversation.send('Why?'));
    await flush();
    expect(conversation.messages[1]).toMatchObject({ error: 'Gemini free limit reached.', pending: false, text: '' });
    expect(conversation.pending).toBe(false);

    mockGenerate.mockResolvedValueOnce(text('Because.'));
    ReactTestRenderer.act(() => conversation.retry(conversation.messages[1].id));
    await flush();
    expect(conversation.messages).toHaveLength(2);
    expect(conversation.messages[1]).toMatchObject({ text: 'Because.', error: null });
    expect(mockGenerate.mock.calls[1][1].contents).toEqual([{ role: 'user', parts: [{ text: 'Why?' }] }]);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('stops an in-flight answer on request and ignores sends without a credential', async () => {
    mockGenerate.mockImplementationOnce(
      (_key: string, request: GenerateRequest) =>
        new Promise((_, reject) => {
          request.signal?.addEventListener('abort', () => reject(new AiError('aborted', 'Stopped.')));
        }),
    );
    const renderer = renderHook();
    ReactTestRenderer.act(() => conversation.send('Long question'));
    expect(conversation.pending).toBe(true);
    ReactTestRenderer.act(() => conversation.stop());
    await flush();
    expect(conversation.messages[1]).toMatchObject({ error: 'Stopped.', pending: false });
    expect(conversation.pending).toBe(false);

    ReactTestRenderer.act(() => conversation.reset());
    expect(conversation.messages).toEqual([]);
    ReactTestRenderer.act(() => renderer.unmount());

    const off = renderHook({ withCredential: null });
    ReactTestRenderer.act(() => conversation.send('Anyone there?'));
    expect(conversation.messages).toEqual([]);
    expect(mockGenerate).toHaveBeenCalledTimes(1);
    ReactTestRenderer.act(() => off.unmount());
  });
});

describe('toHistory and applyStep', () => {
  const user: ChatMessage = { id: 'u', role: 'user', text: 'Q', steps: [], error: null, pending: false };

  it('keeps only completed question and answer pairs', () => {
    expect(
      toHistory([
        user,
        { id: 'a', role: 'assistant', text: 'A', steps: [], error: null, pending: false },
        { id: 'u2', role: 'user', text: 'Q2', steps: [], error: null, pending: false },
        { id: 'b', role: 'assistant', text: '', steps: [], error: 'boom', pending: false },
        { id: 'u3', role: 'user', text: 'Q3', steps: [], error: null, pending: false },
        { id: 'c', role: 'assistant', text: '', steps: [], error: null, pending: true },
      ]),
    ).toEqual([{ question: 'Q', answer: 'A' }]);
  });

  it('updates the running step with the same label and ignores late statuses', () => {
    const pending: ChatMessage = { id: 'a', role: 'assistant', text: '', steps: [], error: null, pending: true };
    const started = applyStep([pending], 'a', { label: 'Step', status: 'running' });
    expect(started[0].steps).toEqual([{ id: expect.any(String), label: 'Step', status: 'running' }]);
    const done = applyStep(started, 'a', { label: 'Step', status: 'done' });
    expect(done[0].steps[0]).toMatchObject({ label: 'Step', status: 'done' });
    expect(applyStep([pending], 'a', { label: 'Step', status: 'done' })[0].steps).toEqual([]);
    expect(applyStep([pending], 'other', { label: 'Step', status: 'running' })[0].steps).toEqual([]);
  });
});

describe('AskScreen', () => {
  async function renderScreen() {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider preference="light">
          <AiSettingsProvider>
            <AskScreen />
          </AiSettingsProvider>
        </ThemeProvider>,
      );
    });
    await flush();
    return renderer;
  }

  it('starts with suggestions and the model in the header', async () => {
    const renderer = await renderScreen();
    expect(screenTexts(renderer)).toContain('Ask AI');
    expect(screenTexts(renderer)).toContain('gemini-a · mockHome');
    expect(screenTexts(renderer)).toContain('Ask about your money');
    expect(screenTexts(renderer)).toContain('Where did I spend the most this month?');
    const composer = renderer.root.find(instance => instance.props.accessibilityLabel === 'Your question');
    expect(composer.props.accessibilityState).toBeUndefined();
    expect(renderer.root.find(instance => instance.props.accessibilityLabel === 'Send').props.accessibilityState.disabled).toBe(true);
    ReactTestRenderer.act(() => renderer.root.find(instance => instance.props.accessibilityLabel === 'Close').props.onPress());
    expect(mockGoBack).toHaveBeenCalled();
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('sends a question, shows progress steps and renders the answer with bold', async () => {
    let answerFirst!: (value: GenerateResult) => void;
    mockGenerate
      .mockImplementationOnce(() => new Promise<GenerateResult>(resolve => {
        answerFirst = resolve;
      }))
      .mockResolvedValueOnce(text('You spent **Rs. 5,400** on food.'));
    const renderer = await renderScreen();
    await ReactTestRenderer.act(async () => {
      renderer.root.find(instance => instance.props.accessibilityLabel === 'Your question').props.onChangeText('How much?');
    });
    await ReactTestRenderer.act(async () => {
      renderer.root.find(instance => instance.props.accessibilityLabel === 'Send').props.onPress();
    });
    expect(screenTexts(renderer)).toContain('How much?');
    expect(screenTexts(renderer)).toContain('Thinking…');
    expect(renderer.root.findAll(instance => instance.props.accessibilityLabel === 'Stop').length).toBeGreaterThan(0);
    await ReactTestRenderer.act(async () => {
      answerFirst(summarizeCall);
    });
    expect(screenTexts(renderer)).toContain('Summarizing mockHome · 2026-12-01 to 2026-12-03');
    await flush(6);
    const texts = screenTexts(renderer);
    expect(texts).toContain('Summarizing mockHome · 2026-12-01 to 2026-12-03');
    expect(texts).toContain('You spent');
    expect(texts).toContain('Rs. 5,400');
    expect(texts).toContain('on food.');
    expect(texts).toContain('New chat');
    expect(renderer.root.findAll(instance => instance.props.accessibilityLabel === 'Stop')).toHaveLength(0);
    ReactTestRenderer.act(() => renderer.unmount());
  });
});
