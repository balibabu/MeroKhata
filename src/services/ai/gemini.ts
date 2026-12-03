export type AiErrorCode =
  | 'invalid_key'
  | 'model_unavailable'
  | 'rate_limited'
  | 'unavailable'
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'blocked'
  | 'empty'
  | 'too_many_steps'
  | 'unknown';

export class AiError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = 'AiError';
    this.code = code;
  }
}

export interface FunctionCall {
  name: string;
  args: Record<string, unknown>;
}

export interface FunctionResponsePart {
  name: string;
  response: Record<string, unknown>;
}

export interface ContentPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: FunctionCall;
  functionResponse?: FunctionResponsePart;
}

export interface Content {
  role: 'user' | 'model';
  parts: ContentPart[];
}

export interface FunctionDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ModelInfo {
  id: string;
  displayName: string;
  methods: string[];
}

export interface GenerateRequest {
  model: string;
  systemInstruction: string;
  contents: Content[];
  tools: FunctionDeclaration[];
  signal?: AbortSignal;
}

export interface GenerateResult {
  parts: ContentPart[];
  text: string;
  functionCalls: FunctionCall[];
  finishReason: string | null;
}

export interface GeminiClient {
  listModels: (key: string, signal?: AbortSignal) => Promise<ModelInfo[]>;
  generate: (key: string, request: GenerateRequest) => Promise<GenerateResult>;
}

export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_TIMEOUT_MS = 45_000;

const KEY_HEADER = 'x-goog-api-key';
const BLOCKED_FINISH_REASONS = ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'];
const SKIPPED_MODELS =
  /embedding|imagen|veo|tts|audio|live|image|banana|robotics|computer|gemma|native|learnlm|ocr|translator|lyria|sculptor|research|antigravity|omni|transcribe/i;

export interface FetchLike {
  (
    url: string,
    init: {
      method: 'GET' | 'POST';
      headers: Record<string, string>;
      body?: string;
      signal?: AbortSignal;
    },
  ): Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;
}

interface RawModel {
  name?: string;
  displayName?: string;
  supportedGenerationMethods?: string[];
}

interface RawPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { name?: string; args?: unknown };
}

interface RawGenerate {
  candidates?: Array<{ content?: { parts?: RawPart[] }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
}

interface HttpErrorBody {
  error?: { message?: string };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function httpToAiError(status: number, body: unknown): AiError {
  const message = (body as HttpErrorBody | null)?.error?.message ?? '';
  if (status === 404) {
    return new AiError('model_unavailable', 'That Gemini model is not available for this key.');
  }
  if (status === 429) {
    return new AiError('rate_limited', 'Gemini free limit reached. Wait a minute and try again, or pick another model in Settings.');
  }
  if (status >= 500) {
    return new AiError('unavailable', 'Gemini is not responding right now. Try again shortly.');
  }
  if (status === 400 || status === 401 || status === 403) {
    if (/api key|api_key|permission/i.test(message) || status !== 400) {
      return new AiError('invalid_key', 'That Gemini API key is not valid. Paste it again or create a new one.');
    }
    return new AiError('unknown', message || 'Gemini rejected the request.');
  }
  return new AiError('unknown', message || `Gemini answered with HTTP ${status}.`);
}

function toGenerateResult(body: unknown): GenerateResult {
  const raw = (body ?? {}) as RawGenerate;
  const candidate = raw.candidates?.[0];
  const parts: ContentPart[] = (candidate?.content?.parts ?? []).map(part => ({
    text: part.text,
    thought: part.thought,
    thoughtSignature: part.thoughtSignature,
    functionCall: part.functionCall?.name
      ? { name: part.functionCall.name, args: isRecord(part.functionCall.args) ? part.functionCall.args : {} }
      : undefined,
  }));
  const text = parts
    .filter(part => typeof part.text === 'string' && !part.thought)
    .map(part => part.text ?? '')
    .join('')
    .trim();
  const functionCalls = parts.flatMap(part => (part.functionCall ? [part.functionCall] : []));
  const finishReason = candidate?.finishReason ?? null;
  if (functionCalls.length === 0 && !text && finishReason && BLOCKED_FINISH_REASONS.includes(finishReason)) {
    throw new AiError('blocked', 'Gemini declined to answer that.');
  }
  return { parts, text, functionCalls, finishReason };
}

const globalFetch: FetchLike = (url, init) => fetch(url, init);

interface SendInit {
  method: 'GET' | 'POST';
  body?: unknown;
  signal?: AbortSignal;
}

async function send(
  fetcher: FetchLike,
  baseUrl: string,
  timeoutMs: number,
  key: string,
  path: string,
  init: SendInit,
): Promise<{ ok: boolean; status: number; body: unknown }> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (init.signal?.aborted) {
    controller.abort();
  } else {
    init.signal?.addEventListener('abort', onAbort);
  }
  try {
    const response = await fetcher(`${baseUrl}${path}`, {
      method: init.method,
      headers: { 'Content-Type': 'application/json', [KEY_HEADER]: key },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { ok: response.ok, status: response.status, body };
  } catch {
    if (timedOut) {
      throw new AiError('timeout', 'Gemini took too long to answer. Try again.');
    }
    if (init.signal?.aborted) {
      throw new AiError('aborted', 'Stopped.');
    }
    throw new AiError('network', 'No internet connection. Check your network and try again.');
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', onAbort);
  }
}

export function createGeminiClient(
  options: { fetch?: FetchLike; baseUrl?: string; timeoutMs?: number } = {},
): GeminiClient {
  const fetcher = options.fetch ?? globalFetch;
  const baseUrl = options.baseUrl ?? GEMINI_BASE_URL;
  const timeoutMs = options.timeoutMs ?? GEMINI_TIMEOUT_MS;
  return {
    async listModels(key, signal) {
      const { ok, status, body } = await send(fetcher, baseUrl, timeoutMs, key, '/models', { method: 'GET', signal });
      if (!ok) {
        throw httpToAiError(status, body);
      }
      const models = (body as { models?: RawModel[] } | null)?.models ?? [];
      return models.flatMap(model => {
        if (!model.name) {
          return [];
        }
        return [
          {
            id: model.name.replace(/^models\//, ''),
            displayName: model.displayName ?? model.name,
            methods: model.supportedGenerationMethods ?? [],
          },
        ];
      });
    },
    async generate(key, request) {
      const path = `/models/${encodeURIComponent(request.model)}:generateContent`;
      const { ok, status, body } = await send(fetcher, baseUrl, timeoutMs, key, path, {
        method: 'POST',
        signal: request.signal,
        body: {
          systemInstruction: { parts: [{ text: request.systemInstruction }] },
          contents: request.contents,
          tools: [{ functionDeclarations: request.tools }],
          generationConfig: { temperature: 0.2 },
        },
      });
      if (!ok) {
        throw httpToAiError(status, body);
      }
      if ((body as RawGenerate | null)?.promptFeedback?.blockReason) {
        throw new AiError('blocked', 'Gemini declined to answer that.');
      }
      return toGenerateResult(body);
    },
  };
}

function modelVersion(id: string): [number, number] {
  const match = /gemini-(\d+)(?:\.(\d+))?/.exec(id);
  return match ? [Number(match[1]), Number(match[2] ?? 0)] : [0, 0];
}

function compareVersionDesc(a: string, b: string): number {
  const [aMajor, aMinor] = modelVersion(a);
  const [bMajor, bMinor] = modelVersion(b);
  return bMajor - aMajor || bMinor - aMinor;
}

function modelTier(id: string): number {
  const thinking = /thinking/.test(id);
  if (/gemini-.*-flash-lite$/.test(id) && !thinking) {
    return 1;
  }
  if (id === 'gemini-flash-lite-latest') {
    return 2;
  }
  if (/gemini-.*-flash$/.test(id) && !thinking) {
    return 3;
  }
  if (id === 'gemini-flash-latest') {
    return 4;
  }
  if (/flash/.test(id) && !thinking) {
    return 5;
  }
  if (/flash/.test(id)) {
    return 6;
  }
  return 7;
}

function isSettled(id: string): boolean {
  return !/preview|exp|latest|beta|alpha|rc/.test(id);
}

export function pickModels(models: ModelInfo[]): string[] {
  const usable = models.filter(model => model.methods.includes('generateContent') && !SKIPPED_MODELS.test(model.id));
  return [...usable]
    .sort(
      (a, b) =>
        modelTier(a.id) - modelTier(b.id) ||
        Number(isSettled(b.id)) - Number(isSettled(a.id)) ||
        compareVersionDesc(a.id, b.id) ||
        a.id.localeCompare(b.id),
    )
    .map(model => model.id);
}

export function pickModel(models: ModelInfo[]): string | null {
  return pickModels(models)[0] ?? null;
}

const PROBE_QUESTION = 'Reply with the single word OK.';
const PROBE_LIMIT = 4;
const NOT_USABLE: AiErrorCode[] = ['unavailable', 'model_unavailable', 'rate_limited', 'blocked', 'empty', 'unknown'];

export async function probeModel(client: GeminiClient, key: string, model: string, signal?: AbortSignal): Promise<boolean> {
  try {
    await client.generate(key, {
      model,
      systemInstruction: 'You are a connectivity check.',
      contents: [{ role: 'user', parts: [{ text: PROBE_QUESTION }] }],
      tools: [],
      signal,
    });
    return true;
  } catch (error) {
    if (error instanceof AiError && NOT_USABLE.includes(error.code)) {
      return false;
    }
    throw error;
  }
}

export async function resolveModels(
  client: GeminiClient,
  key: string,
  preferred: string | null,
  signal?: AbortSignal,
): Promise<string[]> {
  const listed = await client.listModels(key);
  if (preferred && !listed.some(model => model.id === preferred)) {
    throw new AiError('model_unavailable', `There is no model named ${preferred} for this key.`);
  }
  const ranked = pickModels(listed);
  const candidates = preferred ? [preferred, ...ranked.filter(id => id !== preferred)] : ranked;
  if (candidates.length === 0) {
    throw new AiError('model_unavailable', 'No chat model is available for this key.');
  }
  for (const model of candidates.slice(0, PROBE_LIMIT)) {
    if (await probeModel(client, key, model, signal)) {
      return [model, ...candidates.filter(id => id !== model)];
    }
  }
  throw new AiError('unavailable', 'Gemini is busy for this key right now. Try again in a minute.');
}
