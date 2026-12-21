/**
 * The LLM fallback middleware, with every dependency mocked: limiter, semantic cache, knowledge
 * base, prompt and stream. The quota, the semantic cache and the prompt; index.stream.test.ts holds the stream.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { fakeConversation, fakeSocket, runMiddleware, textMessage } from '../../../../test/helpers/chatFakes.ts';
import {
  fallbackMessage,
  QUESTION,
  runToEnd,
  scriptCache,
  scriptStream,
} from '../../../../test/helpers/llmResponseScripts.ts';
import { MODEL_SIZE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import {
  checkSemanticCache,
  createPrompt,
  getKnowledges,
  getPreviousKnowledges,
  parsePreviousMessagesForLLM,
  streamLlmResponse,
} from '../../../controllers/llmController/index.ts';
import { getModelFromLimiter, incrementModelCount } from '../../../controllers/llmController/limiter/index.ts';
import {
  addResponseToSemanticCache,
  createSemanticCache,
} from '../../../controllers/llmController/semanticCache/index.ts';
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
    expect(vi.mocked(streamLlmResponse)).not.toHaveBeenCalled();
  });

  it('answers from a usable cache entry in the language of the question, without the LLM', async () => {
    scriptCache({
      _id: 'cache-id',
      isVerified: true,
      model: 'cached-model',
      modelSize: MODEL_SIZE.SLIM,
      responses: [
        { language: 'en', response: 'Cached in English.' },
        { language: 'fr', response: 'En cache en français.' },
      ],
      shouldUseCache: true,
    });
    const message = fallbackMessage({ detectedLanguage: 'fr', language: 'en' });

    const { passed } = await runMiddleware(llmResponseMiddleware, message);

    expect(passed).toBe(message);
    expect(message).toMatchObject({
      generated: false,
      model: 'cached-model',
      modelSize: MODEL_SIZE.SLIM,
      responseId: RESPONSE_ID.R_LLM,
      responses: [{ content: { isVerified: true, text: 'En cache en français.' }, type: RESPONSE_TYPE.LLM_RESPONSE }],
      semanticCache: 'cache-id',
      semanticCacheCreated: false,
      tokens: { completion: 0, embedding: 4 },
    });
    expect(String(message['knowledges'])).toBe('64b000000000000000000001');
    expect(vi.mocked(getPreviousKnowledges)).not.toHaveBeenCalled();
    expect(vi.mocked(streamLlmResponse)).not.toHaveBeenCalled();
    expect(vi.mocked(incrementModelCount)).not.toHaveBeenCalled();
  });

  it('builds the prompt from the nearest knowledges, then those of the previous answers, and sends the history to the LLM', async () => {
    const message = fallbackMessage();
    const conversation = fakeConversation();
    await runToEnd(message, fakeSocket(), conversation);

    expect(vi.mocked(checkSemanticCache)).toHaveBeenCalledWith(QUESTION, 'message-id');
    expect(vi.mocked(getKnowledges)).toHaveBeenCalledWith({ questionEmbedding: [0.1, 0.2] });
    expect(vi.mocked(createPrompt)).toHaveBeenCalledWith(
      [expect.objectContaining({ knowledgeText: 'a knowledge' }), { knowledgeText: 'a previous knowledge' }],
      QUESTION,
    );
    expect(vi.mocked(getPreviousKnowledges)).toHaveBeenCalledWith(conversation, message);
    // only the entries of its own question
    expect(String(message['knowledges'])).toBe('64b000000000000000000001');
    expect(vi.mocked(parsePreviousMessagesForLLM)).toHaveBeenCalledWith(conversation, message);
    expect(vi.mocked(streamLlmResponse)).toHaveBeenCalledWith(
      'the prompt',
      QUESTION,
      'user-id',
      [{ assistant: 'previous answer', user: 'previous question' }],
      { model: 'large-model' },
    );
  });

  it('asks the LLM with the knowledges of the previous answers when none is close enough to the question', async () => {
    vi.mocked(getKnowledges).mockResolvedValueOnce({ knowledges: [], totalTokens: 0 });
    const message = fallbackMessage();

    await runToEnd(message);

    expect(vi.mocked(createPrompt)).toHaveBeenCalledWith([{ knowledgeText: 'a previous knowledge' }], QUESTION);
    expect(vi.mocked(streamLlmResponse)).toHaveBeenCalled();
    expect(message).toMatchObject({ generated: true, knowledges: [], responseId: RESPONSE_ID.R_LLM });
  });

  it('adds the answer in a new language to a usable cache entry that lacks it', async () => {
    const cache = { _id: 'cache-id', responses: [{ language: 'en', response: 'English.' }], shouldUseCache: true };
    scriptCache(cache);
    const message = fallbackMessage({ detectedLanguage: 'fr' });

    await runToEnd(message);

    expect(vi.mocked(addResponseToSemanticCache)).toHaveBeenCalledWith({
      language: 'fr',
      response: 'Robin works remotely.',
      semanticCache: cache,
    });
    expect(message).toMatchObject({ semanticCache: 'cache-id', semanticCacheCreated: true });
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
