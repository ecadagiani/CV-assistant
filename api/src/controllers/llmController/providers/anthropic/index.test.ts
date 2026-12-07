/** The Anthropic adapter, with the Anthropic client mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the Anthropic API fields are snake_case */
import { describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatRequest } from '../types.ts';

import { anthropicProvider, getAnthropicClient } from './index.ts';

const REQUEST: ChatRequest = {
  messages: [
    { content: 'Q1', role: 'user' },
    { content: '', role: 'assistant' },
    { content: 'Question?', role: 'user' },
  ],
  model: 'claude-haiku-5-5',
  system: 'System.',
  userId: 'user-id',
};

/** A MessageStream: its events, then the final message with its usage. */
function messageStream(texts: string[]) {
  return {
    finalMessage: () =>
      Promise.resolve({
        usage: { cache_creation_input_tokens: null, cache_read_input_tokens: 4, input_tokens: 10, output_tokens: 6 },
      }),
    async *[Symbol.asyncIterator]() {
      yield { message: {}, type: 'message_start' };
      for (const text of texts) {
        await Promise.resolve();
        yield { delta: { text, type: 'text_delta' }, index: 0, type: 'content_block_delta' };
      }
      yield { delta: { thinking: 'hmm', type: 'thinking_delta' }, index: 0, type: 'content_block_delta' };
    },
  };
}

async function collect(events: AsyncGenerator<ChatEvent>): Promise<ChatEvent[]> {
  const result: ChatEvent[] = [];
  for await (const event of events) result.push(event);
  return result;
}

describe('anthropicProvider.streamChat', () => {
  it('streams the text deltas, then the tokens of the final message', async () => {
    const stream = vi
      .spyOn(getAnthropicClient().messages, 'stream')
      .mockReturnValue(messageStream(['Robin ', 'works.']));

    expect(await collect(anthropicProvider.streamChat(REQUEST))).toStrictEqual([
      { text: 'Robin ', type: 'text' },
      { text: 'works.', type: 'text' },
      // the cached tokens of the prompt count as input
      { type: 'usage', usage: { inputTokens: 14, outputTokens: 6, totalTokens: 20 } },
    ]);
    expect(stream).toHaveBeenCalledWith({
      max_tokens: 16_000,
      // the empty assistant message is left out: the API rejects empty text
      messages: [
        { content: 'Q1', role: 'user' },
        { content: 'Question?', role: 'user' },
      ],
      metadata: { user_id: 'user-id' },
      model: 'claude-haiku-5-5',
      system: 'System.',
    });
  });

  it.each([
    ['high', 'high'],
    ['minimal', 'low'],
    ['none', 'low'],
  ] as const)('sends the effort %s as %s', async (effort, expected) => {
    const stream = vi.spyOn(getAnthropicClient().messages, 'stream').mockReturnValue(messageStream([]));

    await collect(anthropicProvider.streamChat({ ...REQUEST, reasoningEffort: effort }));

    expect(stream).toHaveBeenCalledWith(expect.objectContaining({ output_config: { effort: expected } }));
  });
});
