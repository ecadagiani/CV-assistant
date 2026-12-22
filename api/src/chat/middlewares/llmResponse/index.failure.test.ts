/**
 * The LLM fallback middleware, with every dependency mocked: an answer that starts too late or fails.
 * These tests pin what the middleware expects from startAnswer.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { LlmChunk } from '../../../../test/helpers/llmStream.ts';

import { fakeConversation, fakeSocket, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { fallbackMessage, scriptAnswer, scriptStream } from '../../../../test/helpers/llmResponseScripts.ts';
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

describe('llmResponse middleware, answer that fails', () => {
  it('answers with the timeout response when the first chunk takes longer than LLM_TIMEOUT, quota kept', async () => {
    const defaultTimeout = TEST_SETTINGS.LLM_TIMEOUT;
    TEST_SETTINGS.LLM_TIMEOUT = 20;
    scriptAnswer(async function* silent(): AsyncGenerator<LlmChunk> {
      await new Promise<never>(() => undefined);
      yield { isDone: true, response: '' };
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
        yield { isDone: false, response: 'Robin ' };
        stream.readOn = true;
        yield { isDone: true, response: 'Robin works.' };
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

  it('hands an error in the middle of the stream to handleError, without the rest of the chain', async () => {
    scriptAnswer(async function* failing(): AsyncGenerator<LlmChunk> {
      yield { isDone: false, response: 'Robin ' };
      await Promise.resolve();
      throw new Error('connection reset');
    });
    const socket = fakeSocket();
    const conversation = fakeConversation();
    const message = fallbackMessage();

    const { next } = await runMiddleware(llmResponseMiddleware, message, { conversation, socket });

    await vi.waitFor(() => {
      expect(vi.mocked(handleError)).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'connection reset' }),
        [message],
        socket,
        conversation,
        // the first chunk is never sent: the visitor sees no text yet
        { completesResponseId: 'message-id_response0' },
      );
    });
    expect(next).not.toHaveBeenCalled();
    expect(vi.mocked(incrementModelCount)).toHaveBeenCalledOnce();
  });

  it('keeps the text already shown when the stream fails after it', async () => {
    scriptAnswer(async function* failing(): AsyncGenerator<LlmChunk> {
      yield { isDone: false, response: 'Robin ' };
      await Promise.resolve();
      yield { isDone: false, response: 'Robin works ' };
      throw new Error('connection reset');
    });

    await runMiddleware(llmResponseMiddleware, fallbackMessage());

    await vi.waitFor(() => {
      expect(vi.mocked(handleError).mock.lastCall?.[4]).toStrictEqual({ completesResponseId: undefined });
    });
  });

  it.each([
    ['nothing', []],
    ['a line break', ['\n']],
    ['only HTML that is removed', ['<script>alert(1)</script>']],
  ])(
    'replaces the empty text by the error response when the LLM writes %s, without a cache entry',
    async (...[, chunks]) => {
      scriptStream(chunks, 12);
      const socket = fakeSocket();
      const conversation = fakeConversation();
      const message = fallbackMessage();

      const { next } = await runMiddleware(llmResponseMiddleware, message, { conversation, socket });

      await vi.waitFor(() => {
        expect(vi.mocked(handleError)).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ message: 'The LLM answered without text' }),
          [message],
          socket,
          conversation,
          { completesResponseId: 'message-id_response0' },
        );
      });
      expect(next).not.toHaveBeenCalled();
      expect(vi.mocked(incrementModelCount)).toHaveBeenCalledOnce();
      expect(message['tokens']).toStrictEqual({ completion: 12, embedding: 4 });
      expect(vi.mocked(createSemanticCache)).not.toHaveBeenCalled();
    },
  );

  it('closes the stream when the quota cannot be counted after the first chunk', async () => {
    vi.mocked(incrementModelCount).mockRejectedValueOnce(new Error('write failed'));
    const stream = { closed: false, readOn: false };
    scriptAnswer(async function* counted(): AsyncGenerator<LlmChunk> {
      try {
        await Promise.resolve();
        yield { isDone: false, response: 'Robin ' };
        stream.readOn = true;
        yield { isDone: true, response: 'Robin works.' };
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
