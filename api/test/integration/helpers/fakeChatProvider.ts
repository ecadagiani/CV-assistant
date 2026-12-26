/**
 * The LLM in the integration tests, whatever its model (see setup.ts): each request gets the next answer that the test
 * scripted, and fails when there is none. The prompt, the history and the tools that reach it are the real ones.
 */
import { vi } from 'vitest';

import type {
  ChatEvent,
  ChatProvider,
  ChatRequest,
  ToolCall,
} from '../../../src/controllers/llmController/providers/types.ts';

export const streamChat = vi.fn<ChatProvider['streamChat']>(() => {
  throw new Error('The test scripted no answer to this request');
});

/** What the LLM sends back to one request: pieces of text, then the tools that it calls. */
export type Turn = {
  calls?: Omit<ToolCall, 'id'>[];
  texts?: string[];
  /** What the request costs. */
  tokens?: number;
};

/** For a test that does not care about what the LLM writes. */
export const ANY_ANSWER: Turn = { texts: ['An answer.'] };

/** The LLM answers its next requests with these turns, one each. */
export function scriptLlm(...turns: Turn[]): void {
  for (const turn of turns) streamChat.mockImplementationOnce(() => streamTurn(turn));
}

async function* streamTurn({ calls = [], texts = [], tokens = 10 }: Turn): AsyncGenerator<ChatEvent> {
  await Promise.resolve();
  for (const text of texts) yield { text, type: 'text' };
  if (calls.length > 0) {
    const callsWithId = calls.map((call, index) => ({ ...call, id: `call-${String(index)}` }));
    yield { calls: callsWithId, turn: 'a turn with calls', type: 'toolCalls' };
  }
  yield { type: 'usage', usage: { inputTokens: 0, outputTokens: tokens, totalTokens: tokens } };
}

/** The LLM pauses in its next answer: it writes the last pieces of text once the test calls the function returned. */
export function scriptPausedLlm(firstTexts: string[], lastTexts: string[]): () => void {
  const { promise: pause, resolve } = Promise.withResolvers<undefined>();
  streamChat.mockImplementationOnce(async function* writeAroundPause() {
    for (const text of firstTexts) yield { text, type: 'text' };
    await pause;
    for (const text of lastTexts) yield { text, type: 'text' };
  });
  return () => {
    resolve(undefined);
  };
}

/** The LLM starts to answer its next request with these pieces of text, if any, then the connection breaks. */
export function scriptBrokenLlm(...texts: string[]): void {
  streamChat.mockImplementationOnce(async function* breakAfterTexts() {
    for (const text of texts) yield { text, type: 'text' };
    await Promise.resolve();
    throw new Error('connection reset');
  });
}

/** The LLM never answers its next request. */
export function scriptSilentLlm(): void {
  streamChat.mockImplementationOnce(async function* waitForever() {
    await new Promise<never>(() => undefined);
    yield { text: 'Too late.', type: 'text' };
  });
}

/** The last request that the LLM received. */
export function lastLlmRequest(): ChatRequest {
  const [request] = streamChat.mock.lastCall ?? [];
  if (!request) throw new Error('The LLM received no request');
  return request;
}
