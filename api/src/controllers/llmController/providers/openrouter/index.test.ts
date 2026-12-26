/** The OpenRouter adapter, with the client of its SDK mocked. */
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from '../types.ts';

import { getOpenRouterClient, openRouterProvider } from './index.ts';

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'qwen/qwen3-32b',
  system: 'System.',
  userId: 'user-id',
};

describe('openRouterProvider.streamChat', () => {
  it('should give the text as it comes, then the tokens and the cost', async () => {
    const usage = {
      completionTokens: 9,
      completionTokensDetails: { reasoningTokens: 4 },
      cost: 0.0012,
      promptTokens: 12,
      totalTokens: 21,
    };
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      Readable.from([
        { choices: [{ delta: { content: 'Robin ' } }] },
        { choices: [{ delta: {} }] },
        { choices: [{ delta: { content: 'works.' } }] },
        { choices: [], usage },
      ]) as never,
    );

    const events = await Readable.from(openRouterProvider.streamChat(REQUEST)).toArray();

    expect(events).toStrictEqual([
      { text: 'Robin ', type: 'text' },
      { text: 'works.', type: 'text' },
      {
        type: 'usage',
        usage: { costUsd: 0.0012, inputTokens: 12, outputTokens: 9, reasoningTokens: 4, totalTokens: 21 },
      },
    ]);
  });

  it('should send the system prompt as the first message', async () => {
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(Readable.from([]) as never);

    await openRouterProvider.streamChat(REQUEST).next();

    expect(send.mock.lastCall?.[0]).toStrictEqual({
      chatRequest: {
        messages: [
          { content: 'System.', role: 'system' },
          { content: 'Question?', role: 'user' },
        ],
        model: 'qwen/qwen3-32b',
        stream: true,
        user: 'user-id',
      },
    });
  });

  it('should let its caller abort the request', async () => {
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(Readable.from([]) as never);
    const { signal } = new AbortController();

    await openRouterProvider.streamChat(REQUEST, signal).next();

    expect(send.mock.lastCall?.[1]?.signal).toBe(signal);
  });

  it('should send the reasoning effort when there is one', async () => {
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(Readable.from([]) as never);

    await openRouterProvider.streamChat({ ...REQUEST, reasoningEffort: 'low' }).next();

    expect(send.mock.lastCall?.[0].chatRequest.reasoning).toStrictEqual({ effort: 'low' });
  });

  it('should throw when the stream reports a failure', async () => {
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      Readable.from([{ choices: [], error: { code: 502, message: 'Provider down' } }]) as never,
    );

    await expect(openRouterProvider.streamChat(REQUEST).next()).rejects.toThrow(
      'OpenRouter stream error 502: Provider down',
    );
  });
});

describe('openRouterProvider.embed', () => {
  it('should give the embedding with its tokens', async () => {
    vi.spyOn(getOpenRouterClient().embeddings, 'generate').mockResolvedValue({
      data: [{ embedding: [0.3, 0.4] }],
      usage: { totalTokens: 5 },
    } as never);

    const result = await openRouterProvider.embed('qwen/qwen3-embedding-8b', 'Some text');

    expect(result).toStrictEqual({ embedding: [0.3, 0.4], totalTokens: 5 });
  });

  it('should ask for the numbers as floats', async () => {
    const generate = vi
      .spyOn(getOpenRouterClient().embeddings, 'generate')
      .mockResolvedValue({ data: [{ embedding: [0.3, 0.4] }], usage: { totalTokens: 5 } } as never);

    await openRouterProvider.embed('qwen/qwen3-embedding-8b', 'Some text');

    expect(generate).toHaveBeenCalledExactlyOnceWith({
      requestBody: { encodingFormat: 'float', input: 'Some text', model: 'qwen/qwen3-embedding-8b' },
    });
  });

  it.each([
    ['a text', 'Internal error'],
    ['a base64 embedding', { data: [{ embedding: 'AAAA' }] }],
    ['no embedding', { data: [] }],
  ])('should throw when the API gives %s', async (_label, response) => {
    vi.spyOn(getOpenRouterClient().embeddings, 'generate').mockResolvedValue(response as never);

    await expect(openRouterProvider.embed('qwen/qwen3-embedding-8b', 'Some text')).rejects.toThrow(
      'OpenRouter returned no embedding for the model qwen/qwen3-embedding-8b',
    );
  });
});
