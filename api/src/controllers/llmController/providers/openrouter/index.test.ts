/** The OpenRouter adapter, with the OpenRouter client mocked. */
import { describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatRequest } from '../types.ts';

import { getOpenRouterClient, openRouterProvider } from './index.ts';

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'qwen/qwen3-32b',
  system: 'System.',
  userId: 'user-id',
};

async function* stream(...chunks: Record<string, unknown>[]) {
  for (const chunk of chunks) {
    await Promise.resolve();
    yield chunk;
  }
}

async function collect(events: AsyncGenerator<ChatEvent>): Promise<ChatEvent[]> {
  const result: ChatEvent[] = [];
  for await (const event of events) result.push(event);
  return result;
}

describe('openRouterProvider.streamChat', () => {
  it('streams the chat with the system prompt first, and asks the usage', async () => {
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      stream(
        { choices: [{ delta: { content: 'Hello' } }] },
        { choices: [{ delta: {} }] },
        {
          choices: [],
          usage: {
            completionTokens: 9,
            completionTokensDetails: { reasoningTokens: 4 },
            cost: 0.0012,
            promptTokens: 12,
            totalTokens: 21,
          },
        },
      ) as never,
    );

    expect(await collect(openRouterProvider.streamChat({ ...REQUEST, reasoningEffort: 'low' }))).toStrictEqual([
      { text: 'Hello', type: 'text' },
      {
        type: 'usage',
        usage: { costUsd: 0.0012, inputTokens: 12, outputTokens: 9, reasoningTokens: 4, totalTokens: 21 },
      },
    ]);
    expect(send).toHaveBeenCalledWith({
      chatRequest: {
        messages: [{ content: 'System.', role: 'system' }, ...REQUEST.messages],
        model: 'qwen/qwen3-32b',
        reasoning: { effort: 'low' },
        stream: true,
        user: 'user-id',
      },
    });
  });

  it('throws on an error chunk, sent when the provider fails during the stream', async () => {
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      stream({ choices: [], error: { code: 502, message: 'Provider down' } }) as never,
    );

    await expect(collect(openRouterProvider.streamChat(REQUEST))).rejects.toThrow(
      'OpenRouter stream error 502: Provider down',
    );
  });
});

describe('openRouterProvider.embed', () => {
  it('returns the float embedding and its tokens', async () => {
    const generate = vi
      .spyOn(getOpenRouterClient().embeddings, 'generate')
      .mockResolvedValue({ data: [{ embedding: [0.3, 0.4] }], usage: { totalTokens: 5 } } as never);

    expect(await openRouterProvider.embed('qwen/qwen3-embedding-8b', 'Some text')).toStrictEqual({
      embedding: [0.3, 0.4],
      totalTokens: 5,
    });
    expect(generate).toHaveBeenCalledWith({
      requestBody: { encodingFormat: 'float', input: 'Some text', model: 'qwen/qwen3-embedding-8b' },
    });
  });

  it.each([
    ['a text response', 'Internal error'],
    ['a base64 embedding', { data: [{ embedding: 'AAAA' }] }],
    ['no embedding', { data: [] }],
  ])('throws on %s', async (_label, response) => {
    vi.spyOn(getOpenRouterClient().embeddings, 'generate').mockResolvedValue(response as never);

    await expect(openRouterProvider.embed('qwen/qwen3-embedding-8b', 'Some text')).rejects.toThrow(
      'OpenRouter returned no embedding for the model qwen/qwen3-embedding-8b',
    );
  });
});
