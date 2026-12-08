/** The OpenAI adapter, with the OpenAI client mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import { describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatRequest } from '../types.ts';

import { getOpenAiClient, openAiProvider } from './index.ts';

const REQUEST: ChatRequest = {
  messages: [
    { content: 'Q1', role: 'user' },
    { content: 'A1', role: 'assistant' },
    { content: 'Question?', role: 'user' },
  ],
  model: 'gpt-test',
  system: 'System.',
  userId: 'user-id',
};

async function* chunks(...contents: string[]) {
  for (const content of contents) {
    await Promise.resolve();
    yield { choices: [{ delta: { content } }] };
  }
  yield {
    choices: [],
    usage: {
      completion_tokens: 12,
      completion_tokens_details: { reasoning_tokens: 8 },
      prompt_tokens: 30,
      total_tokens: 42,
    },
  };
}

async function collect(events: AsyncGenerator<ChatEvent>): Promise<ChatEvent[]> {
  const result: ChatEvent[] = [];
  for await (const event of events) result.push(event);
  return result;
}

describe('openAiProvider.streamChat', () => {
  it('streams the chat completion with the system prompt first, and asks the usage', async () => {
    const create = vi.spyOn(getOpenAiClient().chat.completions, 'create').mockResolvedValue(chunks('Hi', '') as never);

    expect(await collect(openAiProvider.streamChat(REQUEST))).toStrictEqual([
      { text: 'Hi', type: 'text' },
      { type: 'usage', usage: { inputTokens: 30, outputTokens: 12, reasoningTokens: 8, totalTokens: 42 } },
    ]);
    expect(create).toHaveBeenCalledWith({
      messages: [{ content: 'System.', role: 'system' }, ...REQUEST.messages],
      model: 'gpt-test',
      safety_identifier: 'user-id',
      stream: true,
      stream_options: { include_usage: true },
    });
  });

  it('sends the reasoning effort when there is one', async () => {
    const create = vi.spyOn(getOpenAiClient().chat.completions, 'create').mockResolvedValue(chunks() as never);

    await collect(openAiProvider.streamChat({ ...REQUEST, reasoningEffort: 'minimal' }));

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ reasoning_effort: 'minimal' }));
  });
});

describe('openAiProvider.embed', () => {
  it('returns the float embedding and its tokens', async () => {
    const create = vi
      .spyOn(getOpenAiClient().embeddings, 'create')
      .mockResolvedValue({ data: [{ embedding: [0.1, 0.2] }], usage: { total_tokens: 3 } } as never);

    expect(await openAiProvider.embed('text-embedding-3-small', 'Some text')).toStrictEqual({
      embedding: [0.1, 0.2],
      totalTokens: 3,
    });
    expect(create).toHaveBeenCalledWith({
      encoding_format: 'float',
      input: 'Some text',
      model: 'text-embedding-3-small',
    });
  });

  it('throws when the API returns no embedding', async () => {
    vi.spyOn(getOpenAiClient().embeddings, 'create').mockResolvedValue({
      data: [],
      usage: { total_tokens: 0 },
    } as never);

    await expect(openAiProvider.embed('text-embedding-3-small', 'Some text')).rejects.toThrow(
      'OpenAI returned no embedding for the model text-embedding-3-small',
    );
  });
});
