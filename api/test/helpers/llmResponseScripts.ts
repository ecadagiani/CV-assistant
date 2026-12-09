/** What the llmResponse middleware tests script and run, in a test file that mocks its modules with llmResponseMocks.ts. */
import { expect, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { FakeMessage } from './chatFakes.ts';

import llmResponseMiddleware from '../../src/chat/middlewares/llmResponse/index.ts';
import { checkSemanticCache, streamLlmResponse } from '../../src/controllers/llmController/index.ts';
import { fakeConversation, fakeSocket, runMiddleware, textMessage } from './chatFakes.ts';
import { fakeLlmStream } from './llmStream.ts';

export const QUESTION = 'Where does Robin work?';

export function scriptStream(chunks: string[], totalTokens = 30): void {
  vi.mocked(streamLlmResponse).mockImplementation(fakeLlmStream(chunks, totalTokens));
}

export function scriptCache(semanticCache: Record<string, unknown>): void {
  vi.mocked(checkSemanticCache).mockResolvedValueOnce({
    questionEmbedding: [0.1, 0.2],
    semanticCache,
    totalTokens: 4,
  } as never);
}

export function fallbackMessage(fields: Record<string, unknown> = {}): FakeMessage {
  return textMessage(QUESTION, { _id: 'message-id', responseId: RESPONSE_ID.R_FALLBACK, ...fields });
}

/** Runs the middleware and waits for the end of the stream, which goes on after next. */
export async function runToEnd(message: FakeMessage, socket = fakeSocket(), conversation = fakeConversation()) {
  const result = await runMiddleware(llmResponseMiddleware, message, { conversation, socket });
  await vi.waitFor(() => {
    expect(message.save).toHaveBeenCalled();
  });
  return result;
}
