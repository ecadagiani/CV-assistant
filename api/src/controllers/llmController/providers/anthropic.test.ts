/** The Anthropic adapter, with the client of its SDK mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the Anthropic API fields are snake_case */
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from './types.ts';

import { anthropicProvider, getAnthropicClient } from './anthropic.ts';

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'claude-haiku-5-5',
  system: 'System.',
  userId: 'user-id',
};

/** What the SDK gives: the events of the stream, then the whole message. */
function messageStream({ events = [], usage = {} }: { events?: object[]; usage?: object } = {}) {
  return Object.assign(Readable.from(events), { finalMessage: () => Promise.resolve({ content: [], usage }) }) as never;
}

describe('anthropicProvider.streamChat', () => {
  it('should give the text as it comes, without the thinking', async () => {
    vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(
      messageStream({
        events: [
          { message: {}, type: 'message_start' },
          { delta: { thinking: 'hmm', type: 'thinking_delta' }, index: 0, type: 'content_block_delta' },
          { delta: { text: 'Robin ', type: 'text_delta' }, index: 1, type: 'content_block_delta' },
          { delta: { text: 'works.', type: 'text_delta' }, index: 1, type: 'content_block_delta' },
        ],
      }),
    );

    const events = await Readable.from(anthropicProvider.streamChat(REQUEST)).toArray();

    expect(events).toStrictEqual([
      { text: 'Robin ', type: 'text' },
      { text: 'works.', type: 'text' },
      expect.objectContaining({ type: 'usage' }),
    ]);
  });

  it('should count the cached tokens of the prompt as input', async () => {
    const usage = { cache_creation_input_tokens: 3, cache_read_input_tokens: 4, input_tokens: 10, output_tokens: 6 };
    vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream({ usage }));

    const events = await Readable.from(anthropicProvider.streamChat(REQUEST)).toArray();

    expect(events).toStrictEqual([{ type: 'usage', usage: { inputTokens: 17, outputTokens: 6, totalTokens: 23 } }]);
  });

  it('should send the messages with the system prompt', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());

    await anthropicProvider.streamChat(REQUEST).next();

    expect(stream.mock.lastCall?.[0]).toStrictEqual({
      max_tokens: 16_000,
      messages: [{ content: 'Question?', role: 'user' }],
      metadata: { user_id: 'user-id' },
      model: 'claude-haiku-5-5',
      system: 'System.',
    });
  });

  it('should leave out a blank message, which the API rejects', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());

    await anthropicProvider
      .streamChat({
        ...REQUEST,
        messages: [
          { content: 'First question?', role: 'user' },
          { content: ' ', role: 'assistant' },
          { content: 'Question?', role: 'user' },
        ],
      })
      .next();

    expect(stream.mock.lastCall?.[0].messages).toStrictEqual([
      { content: 'First question?', role: 'user' },
      { content: 'Question?', role: 'user' },
    ]);
  });

  it('should let its caller abort the request', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());
    const { signal } = new AbortController();

    await anthropicProvider.streamChat(REQUEST, signal).next();

    expect(stream.mock.lastCall?.[1]?.signal).toBe(signal);
  });

  it.each([
    ['high', 'high'],
    ['minimal', 'low'],
    ['none', 'low'],
  ] as const)('should send the effort %s as %s', async (reasoningEffort, effort) => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());

    await anthropicProvider.streamChat({ ...REQUEST, reasoningEffort }).next();

    expect(stream.mock.lastCall?.[0].output_config).toStrictEqual({ effort });
  });
});
