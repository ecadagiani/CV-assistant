import { Types } from 'mongoose';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { LlmStreamItem } from '../../../controllers/llmController/completion.ts';

import { fakeContext, fakeMessage, fakeSocket } from '../../../../test/helpers/chatFakes.ts';
import { TimeoutError } from '../../../utils/promise.ts';
import { recordToolTrace, streamAnswer, waitForFirstText } from './streamAnswer.ts';

const EMPTY_TOOL_TRACE = { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [] };

describe('waitForFirstText', () => {
  it('should give the items that follow the first one', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      yield { isDone: false, text: 'Robin ' };
      await Promise.resolve();
      yield { isDone: true, text: 'Robin hikes.', totalTokens: 12 };
    }

    const items = await waitForFirstText(stream(), 1000);

    expect(await Readable.from(items).toArray()).toStrictEqual([
      { isDone: true, text: 'Robin hikes.', totalTokens: 12 },
    ]);
  });

  it('should give the first item when it is also the last', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await Promise.resolve();
      yield { isDone: true, text: '', totalTokens: 12 };
    }

    const items = await waitForFirstText(stream(), 1000);

    expect(items).toStrictEqual([{ isDone: true, text: '', totalTokens: 12 }]);
  });

  it('should reject when the text does not start in time', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await new Promise(() => undefined);
      yield { isDone: true, text: 'Too late.', totalTokens: 12 };
    }

    await expect(waitForFirstText(stream(), 5)).rejects.toThrow(TimeoutError);
  });
});

describe('streamAnswer', () => {
  it('should open an empty response before the text comes', async () => {
    const socket = fakeSocket();

    await streamAnswer(fakeContext({ socket }), {
      items: [{ isDone: true, text: 'Robin hikes.', totalTokens: 12 }],
      model: 'openai:large',
      modelSize: 'LARGE',
      toolTrace: EMPTY_TOOL_TRACE,
    });

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        keepWaiting: true,
        responses: [expect.objectContaining({ content: { isVerified: false, text: '' }, type: 'LLM_RESPONSE' })],
      }),
    );
  });

  it('should send the whole text so far with each piece', async () => {
    const message = fakeMessage({ _id: new Types.ObjectId('0000000000000000000000e1') });
    const socket = fakeSocket();

    await streamAnswer(fakeContext({ message, socket }), {
      items: [
        { isDone: false, text: 'Robin ' },
        { isDone: true, text: 'Robin hikes.', totalTokens: 12 },
      ],
      model: 'openai:large',
      modelSize: 'LARGE',
      toolTrace: EMPTY_TOOL_TRACE,
    });

    expect(vi.mocked(socket.sendStream).mock.calls).toStrictEqual([
      ['0000000000000000000000e1_response0', 'Robin ', false],
      ['0000000000000000000000e1_response0', 'Robin hikes.', true],
    ]);
  });

  it('should complete the message when the text is over', async () => {
    const message = fakeMessage({ tokens: { embedding: 4 } });

    await streamAnswer(fakeContext({ message }), {
      items: [{ isDone: true, text: 'Robin hikes.', totalTokens: 12 }],
      model: 'openai:large',
      modelSize: 'LARGE',
      toolTrace: { ...EMPTY_TOOL_TRACE, embeddingTokens: 3 },
    });

    expect(message).toMatchObject({
      generated: true,
      model: 'openai:large',
      modelSize: 'LARGE',
      repliedAt: expect.any(Date) as Date,
      responseId: 'R_LLM',
      responses: [{ content: { isVerified: false, text: 'Robin hikes.' }, type: 'LLM_RESPONSE' }],
      tokens: { completion: 12, embedding: 7 },
    });
  });

  it('should add below the text the layouts that the LLM displays', async () => {
    const message = fakeMessage();

    await streamAnswer(fakeContext({ message }), {
      items: [{ isDone: true, text: 'One award.', totalTokens: 12 }],
      model: 'openai:large',
      modelSize: 'LARGE',
      toolTrace: { ...EMPTY_TOOL_TRACE, toolCalls: [{ input: { categories: ['reward'] }, name: 'show_timeline' }] },
    });

    expect(message.responses).toMatchObject([
      { content: { text: 'One award.' }, type: 'LLM_RESPONSE' },
      { content: { events: [{ id: 'hackathon_award' }] }, type: 'TIMELINE' },
    ]);
  });

  it('should keep what the visitor sees when the stream fails', async () => {
    async function* items(): AsyncGenerator<LlmStreamItem> {
      yield { isDone: false, text: 'Robin ' };
      await Promise.reject(new Error('connection reset'));
    }
    const message = fakeMessage();
    const toolTrace = { ...EMPTY_TOOL_TRACE, toolCalls: [{ input: {}, name: 'show_skills' }] };

    await expect(
      streamAnswer(fakeContext({ message }), { items: items(), model: 'openai:large', modelSize: 'LARGE', toolTrace }),
    ).rejects.toThrow('connection reset');

    expect(message.responses).toStrictEqual([{ content: { isVerified: false, text: 'Robin ' }, type: 'LLM_RESPONSE' }]);
  });

  it('should record the tools that the LLM called when the stream fails', async () => {
    async function* items(): AsyncGenerator<LlmStreamItem> {
      yield { isDone: false, text: 'Robin ' };
      await Promise.reject(new Error('connection reset'));
    }
    const message = fakeMessage();
    const toolTrace = { ...EMPTY_TOOL_TRACE, toolCalls: [{ input: {}, name: 'show_skills' }] };

    await expect(
      streamAnswer(fakeContext({ message }), { items: items(), model: 'openai:large', modelSize: 'LARGE', toolTrace }),
    ).rejects.toThrow('connection reset');

    expect(message.toolCalls).toStrictEqual([{ input: {}, name: 'show_skills' }]);
  });

  it.each(['', '\n '])('should refuse %j as an answer, whose tokens still count', async (text) => {
    const message = fakeMessage({ tokens: { embedding: 4 } });

    await expect(
      streamAnswer(fakeContext({ message }), {
        items: [{ isDone: true, text, totalTokens: 12 }],
        model: 'openai:large',
        modelSize: 'LARGE',
        toolTrace: EMPTY_TOOL_TRACE,
      }),
    ).rejects.toThrow('The LLM answered without text');

    expect(message.tokens).toStrictEqual({ completion: 12, embedding: 4 });
  });
});

describe('recordToolTrace', () => {
  it('should put the entries that the LLM searched for before those of the question', () => {
    const message = fakeMessage({ knowledges: [new Types.ObjectId('0000000000000000000000f1')] });

    recordToolTrace(message, { ...EMPTY_TOOL_TRACE, searchedKnowledges: ['0000000000000000000000f2'] });

    expect(message.knowledges).toStrictEqual([
      new Types.ObjectId('0000000000000000000000f2'),
      new Types.ObjectId('0000000000000000000000f1'),
    ]);
  });

  it('should add the tokens of the searches to those of the question', () => {
    const message = fakeMessage({ tokens: { embedding: 4 } });

    recordToolTrace(message, { ...EMPTY_TOOL_TRACE, embeddingTokens: 3 });

    expect(message.tokens).toStrictEqual({ embedding: 7 });
  });
});
