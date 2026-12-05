import { AiError, createGeminiClient, httpToAiError, type FetchLike, type ModelInfo } from '@/services/ai/gemini';
import { pickModels, resolveModels } from '@/services/ai/models';

type Reply = { status: number; body: unknown } | { hang: true };

interface Recorded {
  url: string;
  init: Parameters<FetchLike>[1];
}

function fakeFetch(replies: Reply[], onCall?: (call: Recorded) => void) {
  const calls: Recorded[] = [];
  const fetcher: FetchLike = (url, init) => {
    calls.push({ url, init });
    onCall?.({ url, init });
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
    if ('hang' in reply) {
      return new Promise((_, reject) => {
        if (init.signal?.aborted) {
          reject(new Error('aborted'));
          return;
        }
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });
    }
    return Promise.resolve({
      ok: reply.status < 400,
      status: reply.status,
      json: () => Promise.resolve(reply.body),
    });
  };
  return { fetcher, calls };
}

const ok = (body: unknown): Reply => ({ status: 200, body });
const textReply = (text: string) =>
  ok({ candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }] });

const request = {
  model: 'gemini-3.5-flash-lite',
  systemInstruction: 'Be brief.',
  contents: [{ role: 'user' as const, parts: [{ text: 'Hi' }] }],
  tools: [
    {
      name: 'summarize_entries',
      description: 'Totals',
      parameters: { type: 'object', properties: { from: { type: 'string' } }, required: ['from'] },
    },
  ],
};

describe('createGeminiClient.generate', () => {
  it('posts the documented generateContent shape with the key in a header', async () => {
    const { fetcher, calls } = fakeFetch([textReply('Hello')]);
    const client = createGeminiClient({ fetch: fetcher, baseUrl: 'https://example.test/v1beta' });
    const result = await client.generate('KEY', request);
    expect(calls[0].url).toBe('https://example.test/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers['x-goog-api-key']).toBe('KEY');
    expect(JSON.parse(calls[0].init.body ?? '{}')).toEqual({
      systemInstruction: { parts: [{ text: 'Be brief.' }] },
      contents: request.contents,
      tools: [{ functionDeclarations: request.tools }],
      generationConfig: { temperature: 0.2 },
    });
    expect(result).toEqual({ parts: [{ text: 'Hello' }], text: 'Hello', functionCalls: [], finishReason: 'STOP' });
  });

  it('extracts function calls and keeps thought signatures for the echo', async () => {
    const { fetcher } = fakeFetch([
      ok({
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                { text: 'thinking privately', thought: true },
                { thoughtSignature: 'sig-1', functionCall: { name: 'summarize_entries', args: { from: '2026-12-01' } } },
              ],
            },
            finishReason: 'STOP',
          },
        ],
      }),
    ]);
    const result = await createGeminiClient({ fetch: fetcher }).generate('KEY', request);
    expect(result.text).toBe('');
    expect(result.functionCalls).toEqual([{ name: 'summarize_entries', args: { from: '2026-12-01' } }]);
    expect(result.parts[1]).toEqual({
      thoughtSignature: 'sig-1',
      functionCall: { name: 'summarize_entries', args: { from: '2026-12-01' } },
    });
  });

  it('treats a function call without arguments as an empty args object', async () => {
    const { fetcher } = fakeFetch([
      ok({ candidates: [{ content: { parts: [{ functionCall: { name: 'ping' } }] }, finishReason: 'STOP' }] }),
    ]);
    const result = await createGeminiClient({ fetch: fetcher }).generate('KEY', request);
    expect(result.functionCalls).toEqual([{ name: 'ping', args: {} }]);
  });

  it('maps a blocked prompt and a blocked finish reason', async () => {
    const blocked = fakeFetch([ok({ promptFeedback: { blockReason: 'SAFETY' } })]);
    await expect(createGeminiClient({ fetch: blocked.fetcher }).generate('KEY', request)).rejects.toMatchObject({
      code: 'blocked',
    });
    const safety = fakeFetch([
      ok({ candidates: [{ content: { parts: [] }, finishReason: 'SAFETY' }] }),
    ]);
    await expect(createGeminiClient({ fetch: safety.fetcher }).generate('KEY', request)).rejects.toMatchObject({
      code: 'blocked',
    });
  });

  it('turns HTTP failures into user-facing errors', async () => {
    const cases: Array<[number, unknown, string]> = [
      [400, { error: { message: 'API key not valid. Please pass a valid API key.' } }, 'invalid_key'],
      [403, { error: { message: 'Caller does not have permission' } }, 'invalid_key'],
      [404, { error: { message: 'models/x is not found' } }, 'model_unavailable'],
      [429, { error: { message: 'Resource has been exhausted' } }, 'rate_limited'],
      [503, { error: { message: 'The model is overloaded' } }, 'unavailable'],
      [400, { error: { message: 'Invalid argument' } }, 'unknown'],
    ];
    for (const [status, body, code] of cases) {
      expect(httpToAiError(status, body).code).toBe(code);
    }
    const invalid = httpToAiError(400, { error: { message: 'API key not valid.' } });
    expect(invalid).toBeInstanceOf(AiError);
    expect(invalid.message).not.toMatch(/API key not valid/);
  });

  it('reports network failures, timeouts and aborts', async () => {
    const network = createGeminiClient({
      fetch: () => Promise.reject(new TypeError('Network request failed')),
    });
    await expect(network.generate('KEY', request)).rejects.toMatchObject({ code: 'network' });

    const hanging = fakeFetch([{ hang: true }]);
    const slow = createGeminiClient({ fetch: hanging.fetcher, timeoutMs: 15 });
    await expect(slow.generate('KEY', request)).rejects.toMatchObject({ code: 'timeout' });

    const controller = new AbortController();
    controller.abort();
    const aborted = createGeminiClient({ fetch: hanging.fetcher, timeoutMs: 1000 });
    await expect(aborted.generate('KEY', { ...request, signal: controller.signal })).rejects.toMatchObject({
      code: 'aborted',
    });
  });
});

describe('createGeminiClient.listModels', () => {
  it('lists models without the models/ prefix and their methods', async () => {
    const { fetcher, calls } = fakeFetch([
      ok({
        models: [
          { name: 'models/gemini-3.5-flash-lite', displayName: 'Gemini 3.5 Flash Lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.8-flash-tts', supportedGenerationMethods: ['generateContent'] },
        ],
      }),
    ]);
    const models = await createGeminiClient({ fetch: fetcher, baseUrl: 'https://example.test/v1beta' }).listModels('KEY');
    expect(calls[0].url).toBe('https://example.test/v1beta/models');
    expect(calls[0].init.method).toBe('GET');
    expect(models).toEqual([
      { id: 'gemini-3.5-flash-lite', displayName: 'Gemini 3.5 Flash Lite', methods: ['generateContent'] },
      { id: 'gemini-3.8-flash-tts', displayName: 'models/gemini-3.8-flash-tts', methods: ['generateContent'] },
    ]);
  });

  it('raises the key error for an invalid key', async () => {
    const { fetcher } = fakeFetch([{ status: 400, body: { error: { message: 'API key not valid. Please pass a valid API key.' } } }]);
    const rejected = createGeminiClient({ fetch: fetcher }).listModels('bad');
    await expect(rejected).rejects.toMatchObject({ code: 'invalid_key' });
  });
});

const info = (id: string): ModelInfo => ({ id, displayName: id, methods: ['generateContent'] });

describe('pickModels', () => {
  it('prefers stable flash-lite models, then aliases, and skips non-chat models', () => {
    const ranked = pickModels(
      [
        info('gemini-3.8-flash-tts'),
        info('gemini-2.5-pro'),
        info('gemini-3.1-flash-lite-preview'),
        info('gemini-3.1-flash-lite'),
        info('gemini-3.5-flash'),
        info('gemini-3.5-flash-lite'),
        info('gemini-nano-banana-2.1'),
        info('gemini-2.5-flash-lite'),
        info('gemini-flash-latest'),
        info('gemini-flash-lite-latest'),
        info('gemini-robotics-er-2-preview'),
        info('gemini-4-hydrogen'),
        info('antigravity-preview-latest'),
        info('gemini-3.1-pro-preview-customtools'),
        { ...info('embedding-001'), methods: ['embedContent'] },
      ],
    );
    expect(ranked).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.5-flash',
      'gemini-flash-latest',
      'gemini-3.1-flash-lite-preview',
      'gemini-4-hydrogen',
      'gemini-2.5-pro',
      'gemini-3.1-pro-preview-customtools',
    ]);
  });
});

describe('resolveModels', () => {
  function clientAnswering(available: string[]) {
    const probed: string[] = [];
    const client = {
      listModels: jest.fn(async () => [
        info('gemini-3.5-flash-lite'),
        info('gemini-3.1-flash-lite'),
        info('gemini-2.5-flash-lite'),
        info('gemini-3.8-flash'),
      ]),
      generate: jest.fn(async (_key: string, request: { model: string }) => {
        probed.push(request.model);
        if (!available.includes(request.model)) {
          throw new AiError('unavailable', 'busy');
        }
        return { parts: [{ text: 'OK' }], text: 'OK', functionCalls: [], finishReason: 'STOP' };
      }),
    };
    return { client, probed };
  }

  it('puts the first model that actually answers first and keeps the rest as fallbacks', async () => {
    const { client, probed } = clientAnswering(['gemini-3.1-flash-lite', 'gemini-2.5-flash-lite']);
    await expect(resolveModels(client, 'KEY', null)).resolves.toEqual([
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-3.8-flash',
    ]);
    expect(probed).toEqual(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
  });

  it('honours a preferred model but refuses one the key cannot see', async () => {
    const { client } = clientAnswering(['gemini-3.8-flash']);
    await expect(resolveModels(client, 'KEY', 'gemini-3.8-flash')).resolves.toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-2.5-flash-lite',
    ]);
    await expect(resolveModels(client, 'KEY', 'gemini-9-ultra')).rejects.toMatchObject({ code: 'model_unavailable' });
  });

  it('gives up when nothing answers and surfaces key problems', async () => {
    const { client } = clientAnswering([]);
    await expect(resolveModels(client, 'KEY', null)).rejects.toMatchObject({ code: 'unavailable' });
    const invalid = { listModels: jest.fn(async () => []), generate: jest.fn() };
    await expect(resolveModels(invalid, 'KEY', null)).rejects.toMatchObject({ code: 'model_unavailable' });
  });
});
