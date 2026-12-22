/**
 * The LLM fallback middleware, with every dependency mocked: the stream of the answer.
 * These tests pin what the middleware expects from startAnswer.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { LlmChunk } from '../../../../test/helpers/llmStream.ts';

import { fakeSocket, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import {
  fallbackMessage,
  QUESTION,
  runToEnd,
  scriptAnswer,
  scriptStream,
} from '../../../../test/helpers/llmResponseScripts.ts';
import { MODEL_SIZE, RESPONSE_TYPE } from '../../../constants.ts';
import { incrementModelCount } from '../../../controllers/llmController/limiter/index.ts';
import { createSemanticCache } from '../../../controllers/llmController/semanticCache/index.ts';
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
  it('shows an empty response once the first chunk arrives, streams the rest, then passes the answer to next', async () => {
    scriptStream(['Robin ', 'works ', 'remotely.']);
    const socket = fakeSocket();
    const message = fallbackMessage();

    const { next } = await runToEnd(message, socket);

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      buttons: [],
      keepWaiting: true,
      language: 'en',
      responses: [
        expect.objectContaining({
          content: { isVerified: false, text: '' },
          id: 'message-id_response0',
          noDelay: true,
        }),
      ],
    });
    expect(vi.mocked(incrementModelCount)).toHaveBeenCalledWith({ id: 'limiter' }, MODEL_SIZE.LARGE);
    // the first chunk is consumed by the timeout probe and never sent
    expect(socket.sendStream.mock.calls).toStrictEqual([
      ['message-id_response0', 'Robin works ', false],
      ['message-id_response0', 'Robin works remotely.', false],
      ['message-id_response0', 'Robin works remotely.', true],
    ]);
    expect(next).toHaveBeenCalledExactlyOnceWith(message);
    expect(socket.sendStream).toHaveBeenCalledBefore(next);
  });

  it('resolves when the text starts: the waiting message and the reply lock do not wait for the end', async () => {
    let releaseEnd: () => void = () => undefined;
    const end = new Promise<void>((resolve) => {
      releaseEnd = resolve;
    });
    scriptAnswer(async function* slow(): AsyncGenerator<LlmChunk> {
      yield { isDone: false, response: 'Robin ' };
      await end;
      yield { isDone: true, response: 'Robin works.' };
    });

    const message = fallbackMessage();

    const { next } = await runMiddleware(llmResponseMiddleware, message);

    expect(next).not.toHaveBeenCalled();
    const { repliedAt } = message;
    expect(repliedAt).toBeInstanceOf(Date);
    releaseEnd();
    await vi.waitFor(() => {
      expect(next).toHaveBeenCalledOnce();
    });
    expect(message.repliedAt).toBe(repliedAt);
  });

  it('puts the layouts that the LLM displays after its text', async () => {
    const message = fallbackMessage({ toolCalls: [{ input: { categories: ['reward'] }, name: 'show_timeline' }] });

    await runToEnd(message);

    expect(message.responses).toMatchObject([
      { content: { text: 'Robin works remotely.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
      { content: { events: [{ id: 'hackathon_award' }] }, type: RESPONSE_TYPE.TIMELINE },
    ]);
  });

  it('passes the final answer on, sanitized, with the tokens and a new cache entry', async () => {
    scriptStream(['<i>Remote</i>', '<img src=x onerror=alert(1)>'], 42);
    const message = fallbackMessage({ detectedLanguage: null, language: 'fr' });
    const socket = fakeSocket();

    await runToEnd(message, socket);

    // characterization: the stream sends the raw text, only the final answer is sanitized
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
      searchedKnowledges: [],
      toolCalls: [],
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
  });

  it('ends an answer without text like any other, without a cache entry', async () => {
    scriptStream([], 12);
    const socket = fakeSocket();
    const message = fallbackMessage();

    const { next } = await runToEnd(message, socket);

    expect(next).toHaveBeenCalledWith(message);
    expect(vi.mocked(incrementModelCount)).toHaveBeenCalledOnce();
    expect(socket.sendStream.mock.calls).toStrictEqual([['message-id_response0', '', true]]);
    expect(message).toMatchObject({
      generated: true,
      responseId: RESPONSE_ID.R_LLM,
      responses: [{ content: { isVerified: false, text: '' }, type: RESPONSE_TYPE.LLM_RESPONSE }],
      tokens: { completion: 12, embedding: 4 },
    });
    // an entry would repeat the empty answer to other visitors
    expect(vi.mocked(createSemanticCache)).not.toHaveBeenCalled();
  });
});
