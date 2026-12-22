/**
 * The LLM fallback middleware, with every dependency mocked: limiter, semantic cache, knowledge
 * base and answer. The quota, the semantic cache and the knowledge; index.stream.test.ts holds the stream.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { LlmChunk } from '../../../../test/helpers/llmStream.ts';

import { fakeConversation, fakeSocket, runMiddleware, textMessage } from '../../../../test/helpers/chatFakes.ts';
import {
  fallbackMessage,
  QUESTION,
  runToEnd,
  scriptAnswer,
  scriptCache,
  scriptStream,
} from '../../../../test/helpers/llmResponseScripts.ts';
import { MODEL_SIZE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { checkSemanticCache, retrieveKnowledges, startAnswer } from '../../../controllers/llmController/index.ts';
import { getModelFromLimiter, incrementModelCount } from '../../../controllers/llmController/limiter/index.ts';
import {
  addResponseToSemanticCache,
  createSemanticCache,
} from '../../../controllers/llmController/semanticCache/index.ts';
import { handleError } from '../errorChat/index.ts';
import llmResponseMiddleware from './index.ts';

const mocks = vi.hoisted(() => import('../../../../test/helpers/llmResponseMocks.ts'));
vi.mock(import('../errorChat/index.ts'), async () => (await mocks).errorChatMock());
vi.mock(import('../../../controllers/responsesController/responses/index.ts'), async () =>
  (await mocks).responsesMock(),
);
// The string form of vi.mock accepts fakes that do not return documents.
vi.mock('../../../controllers/llmController/index.ts', async (importOriginal) =>
  (await mocks).llmControllerMock(importOriginal),
);
vi.mock('../../../controllers/llmController/limiter/index.ts', async (importOriginal) =>
  (await mocks).limiterMock(importOriginal),
);
vi.mock('../../../controllers/llmController/semanticCache/index.ts', async (importOriginal) =>
  (await mocks).semanticCacheMock(importOriginal),
);

beforeEach(() => {
  scriptStream(['Robin ', 'works remotely.']);
});

describe('llmResponse middleware', () => {
  it('lets any other response pass untouched', async () => {
    const message = textMessage(QUESTION, { responseId: RESPONSE_ID.R_HOBBIES });

    const { passed } = await runMiddleware(llmResponseMiddleware, message);

    expect(passed).toBe(message);
    expect(vi.mocked(getModelFromLimiter)).not.toHaveBeenCalled();
  });

  it('answers the quota text when the user has no LLM quota left, without the cache or the LLM', async () => {
    vi.mocked(getModelFromLimiter).mockResolvedValueOnce({ model: null, modelSize: null });
    const message = fallbackMessage({ language: 'fr' });

    const { passed } = await runMiddleware(llmResponseMiddleware, message);

    expect(passed).toBe(message);
    expect(message).toMatchObject({
      responseId: RESPONSE_ID.R_LLM_QUOTA,
      responses: [{ content: 'R_LLM_QUOTA in fr', type: 'TEXT_RESPONSE' }],
    });
    expect(vi.mocked(checkSemanticCache)).not.toHaveBeenCalled();
    expect(vi.mocked(startAnswer)).not.toHaveBeenCalled();
  });

  it('answers from a usable cache entry in the language of the question, without the LLM', async () => {
    scriptCache({
      _id: 'cache-id',
      isVerified: true,
      model: 'cached-model',
      modelSize: MODEL_SIZE.SLIM,
      responses: [
        { language: 'en', response: 'Cached in English.', searchedKnowledges: [], toolCalls: [] },
        {
          language: 'fr',
          response: 'En cache en français.',
          searchedKnowledges: ['searched', 'both'],
          toolCalls: [{ input: { categories: ['reward'] }, name: 'show_timeline' }],
        },
      ],
      shouldUseCache: true,
    });
    const message = fallbackMessage({ detectedLanguage: 'fr', knowledges: ['both', 'retrieved'], language: 'en' });

    const { passed } = await runMiddleware(llmResponseMiddleware, message);

    expect(passed).toBe(message);
    expect(message).toMatchObject({
      generated: false,
      knowledges: ['searched', 'both', 'retrieved'],
      model: 'cached-model',
      modelSize: MODEL_SIZE.SLIM,
      responseId: RESPONSE_ID.R_LLM,
      responses: [
        { content: { isVerified: true, text: 'En cache en français.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
        { content: { events: [{ id: 'hackathon_award' }] }, type: RESPONSE_TYPE.TIMELINE },
      ],
      semanticCache: 'cache-id',
      semanticCacheCreated: false,
      tokens: { completion: 0, embedding: 4 },
    });
    // recorded for the next answers
    expect(vi.mocked(retrieveKnowledges)).toHaveBeenCalledWith(message, { questionEmbedding: [0.1, 0.2] });
    expect(vi.mocked(startAnswer)).not.toHaveBeenCalled();
    expect(vi.mocked(incrementModelCount)).not.toHaveBeenCalled();
  });

  it('prepares the answer with the knowledges of the question and the model of the quota', async () => {
    const message = fallbackMessage();
    const conversation = fakeConversation();
    await runToEnd(message, fakeSocket(), conversation);

    expect(vi.mocked(checkSemanticCache)).toHaveBeenCalledWith(QUESTION, 'message-id');
    expect(vi.mocked(retrieveKnowledges)).toHaveBeenCalledWith(message, { questionEmbedding: [0.1, 0.2] });
    expect(vi.mocked(startAnswer)).toHaveBeenCalledWith(conversation, message, {
      knowledges: [expect.objectContaining({ knowledgeText: 'a knowledge' })],
      model: 'large-model',
      question: QUESTION,
      signal: expect.any(AbortSignal) as AbortSignal,
      userId: 'user-id',
    });
  });

  it('adds the answer in a new language to a usable cache entry that lacks it', async () => {
    const cache = { _id: 'cache-id', responses: [{ language: 'en', response: 'English.' }], shouldUseCache: true };
    scriptCache(cache);
    const message = fallbackMessage({ detectedLanguage: 'fr', knowledges: ['retrieved'] });
    // what search_knowledge does while the stream is read
    scriptAnswer(async function* searching(): AsyncGenerator<LlmChunk> {
      message.toolCalls.push({ input: { query: 'work' }, name: 'search_knowledge' });
      message.knowledges = ['searched', 'retrieved'];
      await Promise.resolve();
      yield { isDone: true, response: 'Robin works remotely.', totalTokens: 1 };
    });

    await runToEnd(message);

    expect(vi.mocked(addResponseToSemanticCache)).toHaveBeenCalledWith({
      language: 'fr',
      response: 'Robin works remotely.',
      searchedKnowledges: ['searched'],
      semanticCache: cache,
      toolCalls: [{ input: { query: 'work' }, name: 'search_knowledge' }],
    });
    expect(message).toMatchObject({ semanticCache: 'cache-id', semanticCacheCreated: true });
  });

  it('does not add a blank answer to a usable cache entry that lacks its language', async () => {
    scriptCache({ _id: 'cache-id', responses: [{ language: 'en', response: 'English.' }], shouldUseCache: true });
    scriptStream(['\n', ' ']);
    const message = fallbackMessage({ detectedLanguage: 'fr' });

    await runMiddleware(llmResponseMiddleware, message);

    await vi.waitFor(() => {
      expect(vi.mocked(handleError)).toHaveBeenCalledOnce();
    });
    expect(vi.mocked(addResponseToSemanticCache)).not.toHaveBeenCalled();
    expect(vi.mocked(createSemanticCache)).not.toHaveBeenCalled();
    expect(message).not.toHaveProperty('semanticCache');
  });

  it('links the message to an unusable cache entry without changing it', async () => {
    scriptCache({ _id: 'cache-id', responses: [{ language: 'en', response: 'English.' }], shouldUseCache: false });
    const message = fallbackMessage();

    await runToEnd(message);

    expect(vi.mocked(createSemanticCache)).not.toHaveBeenCalled();
    expect(vi.mocked(addResponseToSemanticCache)).not.toHaveBeenCalled();
    expect(message).toMatchObject({ generated: true, semanticCache: 'cache-id', semanticCacheCreated: false });
  });

  it('refuses a fallback message without text before any call to the embedding provider', async () => {
    const message = fallbackMessage({ userMessage: { content: {}, type: USER_MESSAGE_TYPE.INITIATE } });

    await expect(runMiddleware(llmResponseMiddleware, message)).rejects.toThrow('The user message has no text');
    expect(vi.mocked(checkSemanticCache)).not.toHaveBeenCalled();
  });
});
