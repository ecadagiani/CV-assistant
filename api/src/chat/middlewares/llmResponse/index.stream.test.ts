/**
 * The LLM fallback middleware, with every dependency mocked: the stream of the answer, its timeout and its errors.
 * These tests pin what the middleware expects from startAnswer.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { LlmChunk } from '../../../../test/helpers/llmStream.ts';

import { fakeConversation, fakeSocket, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import {
  fallbackMessage,
  QUESTION,
  runToEnd,
  scriptAnswer,
  scriptStream,
} from '../../../../test/helpers/llmResponseScripts.ts';
import { MODEL_SIZE, RESPONSE_TYPE } from '../../../constants.ts';
import { startAnswer } from '../../../controllers/llmController/index.ts';
import { incrementModelCount } from '../../../controllers/llmController/limiter/index.ts';
import { createSemanticCache } from '../../../controllers/llmController/semanticCache/index.ts';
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

describe('llmResponse middleware, stream of the answer', () => {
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

  it('ends an answer without text like any other, without a cache entry', async () => {
    scriptStream([], 12);
    const socket = fakeSocket();
    const message = fallbackMessage();

    const { next } = await runToEnd(message, socket);

    expect(next).toHaveBeenCalledWith(message);
    expect(vi.mocked(incrementModelCount)).toHaveBeenCalledOnce();
    expect(socket.sendStream.mock.calls).toStrictEqual([['message-id_response0', '', true]]);
    expect(message.save).toHaveBeenCalledOnce();
    expect(message).toMatchObject({
      generated: true,
      responseId: RESPONSE_ID.R_LLM,
      responses: [{ content: { isVerified: false, text: '' }, type: RESPONSE_TYPE.LLM_RESPONSE }],
      tokens: { completion: 12, embedding: 4 },
    });
    // an entry would repeat the empty answer to other visitors
    expect(vi.mocked(createSemanticCache)).not.toHaveBeenCalled();
  });

  it('answers with the timeout response when the first chunk takes longer than LLM_TIMEOUT, quota kept', async () => {
    const defaultTimeout = TEST_SETTINGS.LLM_TIMEOUT;
    TEST_SETTINGS.LLM_TIMEOUT = 20;
    scriptAnswer(async function* silent(): AsyncGenerator<LlmChunk> {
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
      expect(vi.mocked(incrementModelCount)).not.toHaveBeenCalled();
      // no tool runs and no other request leaves after the timeout answer
      expect(vi.mocked(startAnswer).mock.lastCall?.[2].signal?.aborted).toBe(true);
    } finally {
      TEST_SETTINGS.LLM_TIMEOUT = defaultTimeout;
    }
  });

  it('closes the stream abandoned after a timeout as soon as its first chunk arrives', async () => {
    const defaultTimeout = TEST_SETTINGS.LLM_TIMEOUT;
    TEST_SETTINGS.LLM_TIMEOUT = 20;
    let releaseFirstChunk: () => void = () => undefined;
    const firstChunk = new Promise<void>((resolve) => {
      releaseFirstChunk = resolve;
    });
    const stream = { closed: false, readOn: false };
    scriptAnswer(async function* late(): AsyncGenerator<LlmChunk> {
      try {
        await firstChunk;
        yield { isDone: false, isStreamDone: false, response: 'Robin ' };
        stream.readOn = true;
        yield { isDone: true, isStreamDone: true, response: 'Robin works.' };
      } finally {
        stream.closed = true;
      }
    });
    try {
      const message = fallbackMessage();
      await runMiddleware(llmResponseMiddleware, message);
      expect(message.responseId).toBe(RESPONSE_ID.R_LLM_TIMEOUT);

      releaseFirstChunk();

      await vi.waitFor(() => {
        expect(stream.closed).toBe(true);
      });
      expect(stream.readOn).toBe(false);
    } finally {
      TEST_SETTINGS.LLM_TIMEOUT = defaultTimeout;
    }
  });

  it('lets an error of the first chunk reach the error middleware', async () => {
    // eslint-disable-next-line require-yield -- the stream fails before its first chunk
    scriptAnswer(async function* failing(): AsyncGenerator<LlmChunk> {
      await Promise.resolve();
      throw new Error('401 Unauthorized');
    });

    await expect(runMiddleware(llmResponseMiddleware, fallbackMessage())).rejects.toThrow('401 Unauthorized');
    expect(vi.mocked(incrementModelCount)).not.toHaveBeenCalled();
  });

  it('hands an error in the middle of the stream to handleError, after next', async () => {
    scriptAnswer(async function* failing(): AsyncGenerator<LlmChunk> {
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
    expect(vi.mocked(incrementModelCount)).toHaveBeenCalledOnce();
  });

  it('closes the stream when the quota cannot be counted after the first chunk', async () => {
    vi.mocked(incrementModelCount).mockRejectedValueOnce(new Error('write failed'));
    const stream = { closed: false, readOn: false };
    scriptAnswer(async function* counted(): AsyncGenerator<LlmChunk> {
      try {
        await Promise.resolve();
        yield { isDone: false, isStreamDone: false, response: 'Robin ' };
        stream.readOn = true;
        yield { isDone: true, isStreamDone: true, response: 'Robin works.' };
      } finally {
        stream.closed = true;
      }
    });

    await expect(runMiddleware(llmResponseMiddleware, fallbackMessage())).rejects.toThrow('write failed');
    await vi.waitFor(() => {
      expect(stream.closed).toBe(true);
    });
    expect(stream.readOn).toBe(false);
  });
});
