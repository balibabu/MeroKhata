import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { describeError } from '@/lib/errors';
import type { Workspace } from '@/models/workspace';
import { askAssistant, type AssistantContext, type ConversationTurn, type ToolStepEvent } from '@/services/ai/agent';
import type { AiCredential } from '@/services/ai/credential';
import { createGeminiClient, type GeminiClient } from '@/services/ai/gemini';
import { fetchEntriesInRange } from '@/services/firestore/entryQueries';
import type { ChatMessage } from './types';

interface Options {
  workspaces: Workspace[];
  uid: string;
  credential: AiCredential | null;
  client?: GeminiClient;
}

interface UseAskConversationResult {
  messages: ChatMessage[];
  pending: boolean;
  send: (text: string) => void;
  stop: () => void;
  retry: (assistantMessageId: string) => void;
  reset: () => void;
}

let counter = 0;

function nextId(): string {
  counter += 1;
  return `m${counter}`;
}

export function toHistory(messages: ChatMessage[]): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  for (let index = 1; index < messages.length; index += 1) {
    const answer = messages[index];
    const question = messages[index - 1];
    if (answer.role === 'assistant' && !answer.pending && !answer.error && answer.text && question.role === 'user') {
      turns.push({ question: question.text, answer: answer.text });
    }
  }
  return turns;
}

export function applyStep(messages: ChatMessage[], id: string, event: ToolStepEvent): ChatMessage[] {
  return messages.map(message => {
    if (message.id !== id) {
      return message;
    }
    const running = message.steps.findIndex(step => step.label === event.label && step.status === 'running');
    if (running === -1) {
      return event.status === 'running'
        ? { ...message, steps: [...message.steps, { id: nextId(), label: event.label, status: event.status }] }
        : message;
    }
    const steps = message.steps.slice();
    steps[running] = { ...steps[running], status: event.status };
    return { ...message, steps };
  });
}

export function useAskConversation(options: Options): UseAskConversationResult {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const messagesRef = useRef<ChatMessage[]>([]);
  const controllerRef = useRef<AbortController | null>(null);
  const client = useMemo(() => options.client ?? createGeminiClient(), [options.client]);

  const commit = useCallback((update: (previous: ChatMessage[]) => ChatMessage[]) => {
    const next = update(messagesRef.current);
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const send = useCallback(
    (text: string) => {
      const question = text.trim();
      if (!question || !options.credential || !options.uid) {
        return;
      }
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const assistantId = nextId();
      const history = toHistory(messagesRef.current);
      commit(previous => [
        ...previous,
        { id: nextId(), role: 'user', text: question, steps: [], error: null, pending: false },
        { id: assistantId, role: 'assistant', text: '', steps: [], error: null, pending: true },
      ]);
      setPending(true);
      const context: AssistantContext = {
        now: new Date(),
        workspaces: options.workspaces,
        uid: options.uid,
        fetchEntries: fetchEntriesInRange,
      };
      askAssistant({
        client,
        credential: options.credential,
        question,
        history,
        context,
        signal: controller.signal,
        onStep: event => commit(previous => applyStep(previous, assistantId, event)),
      })
        .then(answer =>
          commit(previous =>
            previous.map(message => (message.id === assistantId ? { ...message, text: answer, pending: false } : message)),
          ),
        )
        .catch(error =>
          commit(previous =>
            previous.map(message =>
              message.id === assistantId
                ? { ...message, pending: false, error: controller.signal.aborted ? 'Stopped.' : describeError(error) }
                : message,
            ),
          ),
        )
        .finally(() => {
          if (controllerRef.current === controller) {
            controllerRef.current = null;
            setPending(false);
          }
        });
    },
    [client, commit, options.credential, options.uid, options.workspaces],
  );

  const stop = useCallback(() => controllerRef.current?.abort(), []);

  const retry = useCallback(
    (id: string) => {
      const current = messagesRef.current;
      const index = current.findIndex(message => message.id === id);
      if (index <= 0 || current[index - 1].role !== 'user') {
        return;
      }
      const question = current[index - 1].text;
      commit(previous => previous.filter((_, position) => position !== index && position !== index - 1));
      send(question);
    },
    [commit, send],
  );

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    commit(() => []);
  }, [commit]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { messages, pending, send, stop, retry, reset };
}
