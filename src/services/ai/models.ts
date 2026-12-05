import { AiError, type AiErrorCode, type GeminiClient, type ModelInfo } from './gemini';

const SKIPPED_MODELS =
  /embedding|imagen|veo|tts|audio|live|image|banana|robotics|computer|gemma|native|learnlm|ocr|translator|lyria|sculptor|research|antigravity|omni|transcribe/i;

const PROBE_QUESTION = 'Reply with the single word OK.';
const PROBE_LIMIT = 4;
const NOT_USABLE: AiErrorCode[] = ['unavailable', 'model_unavailable', 'rate_limited', 'blocked', 'empty', 'unknown'];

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
