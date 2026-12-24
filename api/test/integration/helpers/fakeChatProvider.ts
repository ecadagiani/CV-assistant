/**
 * The provider that answers every LLM model in the integration tests: test/integration/setup.ts puts it in place of
 * the real ones. The prompt, the tools and the history that reach it are those of the API.
 */
import { vi } from 'vitest';

import type {
  ChatEvent,
  ChatProvider,
  ChatRequest,
  ToolCall,
} from '../../../src/controllers/llmController/providers/types.ts';

/** Scripted by the functions below, or by a test with mockImplementation. */
export const streamChat = vi.fn<ChatProvider['streamChat']>();

/** What one request to the LLM streams: pieces of text, then the tools it calls. */
export type Turn = { calls?: Omit<ToolCall, 'id'>[]; texts?: string[] };

async function* streamTurn({ calls = [], texts = [] }: Turn, totalTokens: number): AsyncGenerator<ChatEvent> {
  await Promise.resolve();
  for (const text of texts) yield { text, type: 'text' };
  if (calls.length > 0) {
    const callsWithId = calls.map((call, index) => ({ ...call, id: `call-${String(index)}` }));
    yield { calls: callsWithId, turn: 'a turn with calls', type: 'toolCalls' };
  }
  yield { type: 'usage', usage: { inputTokens: 0, outputTokens: totalTokens, totalTokens } };
}

/** The LLM answers every request with these pieces of text. */
export function scriptLlmStream(texts: string[], totalTokens: number): void {
  streamChat.mockImplementation(() => streamTurn({ texts }, totalTokens));
}

/** The LLM answers the next requests with these turns, one each, of `tokensPerTurn` tokens. */
export function scriptLlmTurns(turns: Turn[], tokensPerTurn: number): void {
  for (const turn of turns) streamChat.mockImplementationOnce(() => streamTurn(turn, tokensPerTurn));
}

/** The last request that the LLM received. */
export function lastLlmRequest(): ChatRequest {
  const [request] = streamChat.mock.lastCall ?? [];
  if (!request) throw new Error('The LLM received no request');
  return request;
}
