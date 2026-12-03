import { describeError } from '@/lib/errors';
import type { AiCredential } from './credential';
import { AiError, type Content, type ContentPart, type GeminiClient } from './gemini';
import type { PromptContext } from './prompts';
import { systemInstruction } from './prompts';
import { describeToolCall, runTool, toolDeclarations, type ToolContext } from './tools';

export type StepStatus = 'running' | 'done' | 'failed';

export interface ToolStepEvent {
  label: string;
  status: StepStatus;
}

export interface ConversationTurn {
  question: string;
  answer: string;
}

export type AssistantContext = PromptContext & ToolContext;

export interface AssistantRequest {
  client: GeminiClient;
  credential: AiCredential;
  question: string;
  history: ConversationTurn[];
  context: AssistantContext;
  onStep?: (event: ToolStepEvent) => void;
  signal?: AbortSignal;
  maxRounds?: number;
}

export const MAX_TOOL_ROUNDS = 5;
export const HISTORY_LIMIT = 6;
const FALLBACK_CODES: AiError['code'][] = ['unavailable', 'model_unavailable'];

export async function askAssistant(request: AssistantRequest): Promise<string> {
  const models = request.credential.models;
  for (const [index, model] of models.entries()) {
    try {
      return await runTurn(request, model);
    } catch (error) {
      const fallback = error instanceof AiError && FALLBACK_CODES.includes(error.code) && index < models.length - 1;
      if (!fallback) {
        throw error;
      }
    }
  }
  throw new AiError('model_unavailable', 'No Gemini model is available for this key.');
}

async function runTurn(request: AssistantRequest, model: string): Promise<string> {
  const maxRounds = request.maxRounds ?? MAX_TOOL_ROUNDS;
  const contents: Content[] = [
    ...request.history.slice(-HISTORY_LIMIT).flatMap(turn => [
      { role: 'user' as const, parts: [{ text: turn.question }] },
      { role: 'model' as const, parts: [{ text: turn.answer }] },
    ]),
    { role: 'user', parts: [{ text: request.question }] },
  ];
  for (let round = 0; round < maxRounds; round += 1) {
    const result = await request.client.generate(request.credential.key, {
      model,
      systemInstruction: systemInstruction(request.context),
      contents,
      tools: toolDeclarations,
      signal: request.signal,
    });
    if (result.functionCalls.length === 0) {
      if (!result.text) {
        throw new AiError('empty', 'Gemini returned an empty answer. Try again.');
      }
      return result.text;
    }
    if (round === maxRounds - 1) {
      throw new AiError('too_many_steps', 'That question needs too many lookups. Try a narrower one.');
    }
    contents.push({ role: 'model', parts: result.parts });
    const responses: ContentPart[] = [];
    for (const call of result.functionCalls) {
      const label = describeToolCall(call, request.context);
      request.onStep?.({ label, status: 'running' });
      let response: Record<string, unknown>;
      try {
        response = await runTool(call, request.context);
      } catch (error) {
        response = { error: describeError(error) };
      }
      request.onStep?.({ label, status: 'error' in response ? 'failed' : 'done' });
      responses.push({ functionResponse: { name: call.name, response } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  throw new AiError('too_many_steps', 'That question needs too many lookups. Try a narrower one.');
}
