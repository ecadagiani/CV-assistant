/**
 * The mocks of the llmResponse middleware tests: every dependency of the middleware, faked. Each test file passes
 * them to vi.mock, which is hoisted above the imports and so can only reach this file through `vi.hoisted`.
 * This file imports none of the modules it mocks.
 */
import { vi } from 'vitest';

import { MODEL_SIZE } from '../../src/constants.ts';

const KNOWLEDGE = { distance: 0.1, knowledgeId: '64b000000000000000000001', knowledgeText: 'a knowledge' };

type ImportOriginal = <Module>() => Promise<Module>;

export const errorChatMock = () => ({ handleError: vi.fn(() => Promise.resolve()) });

export const responsesMock = () => ({
  getResponse: vi.fn((id: string) => ({ language }: { language?: string | undefined }) => [
    { content: `${id} in ${String(language)}`, type: 'TEXT_RESPONSE' as const },
  ]),
});

// The real modules stay behind the overrides, so that a new export used by the middleware does
// not break every test.
export const llmControllerMock = async (importOriginal: ImportOriginal) => ({
  ...(await importOriginal<object>()),
  checkSemanticCache: vi.fn(() =>
    Promise.resolve({ questionEmbedding: [0.1, 0.2], semanticCache: null, totalTokens: 4 }),
  ),
  createPrompt: vi.fn(() => Promise.resolve('the prompt')),
  getKnowledges: vi.fn(() => Promise.resolve({ knowledges: [KNOWLEDGE], totalTokens: 0 })),
  getPreviousKnowledges: vi.fn(() => Promise.resolve([{ knowledgeText: 'a previous knowledge' }])),
  parsePreviousMessagesForLLM: vi.fn(() =>
    Promise.resolve([{ assistant: 'previous answer', user: 'previous question' }]),
  ),
  streamLlmResponse: vi.fn(),
});

export const limiterMock = async (importOriginal: ImportOriginal) => ({
  ...(await importOriginal<object>()),
  getLlmLimiterForConversation: vi.fn(() => Promise.resolve({ id: 'limiter' })),
  getModelFromLimiter: vi.fn(() => Promise.resolve({ model: 'large-model', modelSize: MODEL_SIZE.LARGE })),
  incrementModelCount: vi.fn(() => Promise.resolve()),
});

export const semanticCacheMock = async (importOriginal: ImportOriginal) => ({
  ...(await importOriginal<object>()),
  addResponseToSemanticCache: vi.fn(({ semanticCache }: { semanticCache: unknown }) => Promise.resolve(semanticCache)),
  createSemanticCache: vi.fn(() => Promise.resolve({ _id: 'new-cache' })),
});
