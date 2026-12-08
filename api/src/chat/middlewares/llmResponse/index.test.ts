/**
 * The LLM fallback middleware, with every dependency mocked: limiter, semantic cache, knowledge
 * base, prompt and stream. These tests pin what the middleware expects from streamLlmResponse.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { FakeMessage } from '../../../../test/helpers/chatFakes.ts';
import type { LlmChunk } from '../../../../test/helpers/llmStream.ts';

import { fakeConversation, fakeSocket, runMiddleware, textMessage } from '../../../../test/helpers/chatFakes.ts';
import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { fakeLlmStream } from '../../../../test/helpers/llmStream.ts';
import { MODEL_SIZE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import {
  checkSemanticCache,
  createPrompt,
  getKnowledges,
  parsePreviousMessagesForLLM,
  streamLlmResponse,
} from '../../../controllers/llmController/index.ts';
import { getModelFromLimiter, incrementModelCount } from '../../../controllers/llmController/limiter/index.ts';
import {
  addResponseToSemanticCache,
  createSemanticCache,
} from '../../../controllers/llmController/semanticCache/index.ts';
import { handleError } from '../errorChat/index.ts';
import llmResponseMiddleware from './index.ts';

vi.mock(import('../errorChat/index.ts'), () => ({ handleError: vi.fn(() => Promise.resolve()) }));
vi.mock(import('../../../controllers/responsesController/responses/index.ts'), () => ({
  getResponse: vi.fn((id: string) => ({ language }: { language?: string | undefined }) => [
    { content: `${id} in ${String(language)}`, type: 'TEXT_RESPONSE' as const },
  ]),
}));
// The real modules stay behind the overrides, so that a new export used by the middleware does
// not break every test. The string form of vi.mock accepts fakes that do not return documents.
vi.mock('../../../controllers/llmController/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  checkSemanticCache: vi.fn(() =>
    Promise.resolve({ questionEmbedding: [0.1, 0.2], semanticCache: null, totalTokens: 4 }),
  ),
  createPrompt: vi.fn(() => Promise.resolve('the prompt')),
  getKnowledges: vi.fn(() => Promise.resolve({ knowledges: [{ knowledgeText: 'a knowledge' }], totalTokens: 0 })),
  parsePreviousMessagesForLLM: vi.fn(() =>
    Promise.resolve([{ assistant: 'previous answer', user: 'previous question' }]),
  ),
  streamLlmResponse: vi.fn(),
}));
vi.mock('../../../controllers/llmController/limiter/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getLlmLimiterForConversation: vi.fn(() => Promise.resolve({ id: 'limiter' })),
  getModelFromLimiter: vi.fn(() => Promise.resolve({ model: 'large-model', modelSize: MODEL_SIZE.LARGE })),
  incrementModelCount: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../../controllers/llmController/semanticCache/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  addResponseToSemanticCache: vi.fn(({ semanticCache }: { semanticCache: unknown }) => Promise.resolve(semanticCache)),
  createSemanticCache: vi.fn(() => Promise.resolve({ _id: 'new-cache' })),
}));

const QUESTION = 'Where does Robin work?';

function scriptStream(chunks: string[], totalTokens = 30): void {
  vi.mocked(streamLlmResponse).mockImplementation(fakeLlmStream(chunks, totalTokens));
}

function scriptCache(semanticCache: Record<string, unknown>): void {
  vi.mocked(checkSemanticCache).mockResolvedValueOnce({
    questionEmbedding: [0.1, 0.2],
    semanticCache,
    totalTokens: 4,
  } as never);
}

function fallbackMessage(fields: Record<string, unknown> = {}): FakeMessage {
  return textMessage(QUESTION, { _id: 'message-id', responseId: RESPONSE_ID.R_FALLBACK, ...fields });
}

/** Runs the middleware and waits for the end of the stream, which goes on after next. */
async function runToEnd(message: FakeMessage, socket = fakeSocket(), conversation = fakeConversation()) {
  const result = await runMiddleware(llmResponseMiddleware, message, { conversation, socket });
  await vi.waitFor(() => {
    expect(message.save).toHaveBeenCalled();
  });
  return result;
}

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

  it('keeps the fallback response when the user has no LLM quota left', async () => {
    vi.mocked(getModelFromLimiter).mockResolvedValueOnce({ model: null, modelSize: null });
    const message = fallbackMessage();

    const { passed } = await runMiddleware(llmResponseMiddleware, message);

    expect(passed).toBe(message);
    expect(message.responseId).toBe(RESPONSE_ID.R_FALLBACK);
    expect(vi.mocked(checkSemanticCache)).not.toHaveBeenCalled();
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
    expect(vi.mocked(streamLlmResponse)).not.toHaveBeenCalled();
    expect(vi.mocked(incrementModelCount)).not.toHaveBeenCalled();
  });

  it('builds the prompt from the nearest knowledges and sends the history to the LLM', async () => {
    const message = fallbackMessage();
    const conversation = fakeConversation();
    await runToEnd(message, fakeSocket(), conversation);

    expect(vi.mocked(checkSemanticCache)).toHaveBeenCalledWith(QUESTION, 'message-id');
    expect(vi.mocked(getKnowledges)).toHaveBeenCalledWith({ questionEmbedding: [0.1, 0.2] });
    expect(vi.mocked(createPrompt)).toHaveBeenCalledWith([{ knowledgeText: 'a knowledge' }], QUESTION);
    expect(vi.mocked(parsePreviousMessagesForLLM)).toHaveBeenCalledWith(conversation, message);
    expect(vi.mocked(streamLlmResponse)).toHaveBeenCalledWith(
      'the prompt',
      QUESTION,
      'user-id',
      [{ assistant: 'previous answer', user: 'previous question' }],
      { model: 'large-model' },
    );
  });

  it('passes an empty LLM response to next once the first chunk arrives, then streams the rest', async () => {
    scriptStream(['Robin ', 'works ', 'remotely.']);
    const socket = fakeSocket();
    const message = fallbackMessage();

    const { next } = await runToEnd(message, socket);

    expect(next).toHaveBeenCalledWith(message);
    expect(vi.mocked(incrementModelCount)).toHaveBeenCalledWith({ id: 'limiter' }, MODEL_SIZE.LARGE);
    // the first chunk is consumed by the timeout probe and never sent
    expect(socket.sendStream.mock.calls).toStrictEqual([
      ['message-id_response0', 'Robin works ', false],
      ['message-id_response0', 'Robin works remotely.', true],
      ['message-id_response0', 'Robin works remotely.', true],
    ]);
  });

  it('saves the final answer, sanitized, with the tokens and a new cache entry', async () => {
    scriptStream(['<i>Remote</i>', '<img src=x onerror=alert(1)>'], 42);
    const message = fallbackMessage({ detectedLanguage: null, language: 'fr' });
    const socket = fakeSocket();

    await runToEnd(message, socket);

    // characterization: the stream sends the raw text, only the saved answer is sanitized
    expect(socket.sendStream).toHaveBeenLastCalledWith(
      'message-id_response0',
      '<i>Remote</i><img src=x onerror=alert(1)>',
      true,
    );
    expect(vi.mocked(createSemanticCache)).toHaveBeenCalledWith({
      language: 'fr',
      messageId: 'message-id',
      model: 'large-model',
      modelSize: MODEL_SIZE.LARGE,
      prompt: 'the prompt',
      question: QUESTION,
      questionEmbedding: [0.1, 0.2],
      response: '<i>Remote</i>',
    });
    expect(message).toMatchObject({
      generated: true,
      model: 'large-model',
      modelSize: MODEL_SIZE.LARGE,
      responseId: RESPONSE_ID.R_LLM,
      responses: [{ content: { isVerified: false, text: '<i>Remote</i>' }, type: RESPONSE_TYPE.LLM_RESPONSE }],
      semanticCache: 'new-cache',
      semanticCacheCreated: true,
      tokens: { completion: 42, embedding: 4 },
    });
    expect(message.markModified).toHaveBeenCalledWith('responses');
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

  it('answers with the timeout response when the first chunk takes longer than LLM_TIMEOUT, quota spent', async () => {
    const defaultTimeout = TEST_SETTINGS.LLM_TIMEOUT;
    TEST_SETTINGS.LLM_TIMEOUT = 20;
    vi.mocked(streamLlmResponse).mockImplementation(async function* silent(): AsyncGenerator<LlmChunk> {
      await new Promise<never>(() => undefined);
      yield { isDone: true, isStreamDone: true, response: '' };
    });
    const message = fallbackMessage({ language: 'fr' });
    try {
      const { passed } = await runMiddleware(llmResponseMiddleware, message);

      expect(passed).toBe(message);
      expect(message).toMatchObject({
        responseId: RESPONSE_ID.R_LLM_TIMEOUT,
        responses: [{ content: 'R_LLM_TIMEOUT in fr', type: 'TEXT_RESPONSE' }],
      });
      expect(vi.mocked(incrementModelCount)).toHaveBeenCalled();
    } finally {
      TEST_SETTINGS.LLM_TIMEOUT = defaultTimeout;
    }
  });

  it('refuses a fallback message without text before any call to the embedding provider', async () => {
    const message = fallbackMessage({ userMessage: { content: {}, type: USER_MESSAGE_TYPE.INITIATE } });

    await expect(runMiddleware(llmResponseMiddleware, message)).rejects.toThrow('The user message has no text');
    expect(vi.mocked(checkSemanticCache)).not.toHaveBeenCalled();
  });

  it('lets an error of the first chunk reach the error middleware', async () => {
    // eslint-disable-next-line require-yield -- the stream fails before its first chunk
    vi.mocked(streamLlmResponse).mockImplementation(async function* failing(): AsyncGenerator<LlmChunk> {
      await Promise.resolve();
      throw new Error('401 Unauthorized');
    });

    await expect(runMiddleware(llmResponseMiddleware, fallbackMessage())).rejects.toThrow('401 Unauthorized');
  });

  it('hands an error in the middle of the stream to handleError, after next', async () => {
    vi.mocked(streamLlmResponse).mockImplementation(async function* failing(): AsyncGenerator<LlmChunk> {
      yield { isDone: false, isStreamDone: false, response: 'Robin ' };
      await Promise.resolve();
      throw new Error('connection reset');
    });
    const socket = fakeSocket();
    const conversation = fakeConversation();
    const message = fallbackMessage();

    const { next } = await runMiddleware(llmResponseMiddleware, message, { conversation, socket });

    expect(next).toHaveBeenCalled();
    await vi.waitFor(() => {
      expect(vi.mocked(handleError)).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'connection reset' }),
        [message],
        socket,
        conversation,
      );
    });
    expect(message.save).not.toHaveBeenCalled();
  });
});
