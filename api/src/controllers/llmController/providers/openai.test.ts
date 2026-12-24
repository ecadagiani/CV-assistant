/** The OpenAI adapter, with the client of its SDK mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from './types.ts';

import { getOpenAiClient, openAiProvider } from './openai.ts';

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'gpt-test',
  system: 'System.',
  userId: 'user-id',
};

describe('openAiProvider.streamChat', () => {
  it('should give the text as it comes', async () => {
    vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(
      Readable.from([
        { type: 'response.created' },
        { delta: 'Robin ', type: 'response.output_text.delta' },
        { delta: 'works.', type: 'response.output_text.delta' },
        { item: { type: 'message' }, type: 'response.output_item.done' },
      ]) as never,
    );

    const events = await Readable.from(openAiProvider.streamChat(REQUEST)).toArray();

    expect(events).toStrictEqual([
      { text: 'Robin ', type: 'text' },
      { text: 'works.', type: 'text' },
    ]);
  });

  // incomplete: the answer reached a limit
  it.each(['response.completed', 'response.incomplete'])('should give the tokens when it gets %s', async (type) => {
    const usage = {
      input_tokens: 30,
      output_tokens: 12,
      output_tokens_details: { reasoning_tokens: 8 },
      total_tokens: 42,
    };
    vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(
      Readable.from([{ response: { usage }, type }]) as never,
    );

    const events = await Readable.from(openAiProvider.streamChat(REQUEST)).toArray();

    expect(events).toStrictEqual([
      { type: 'usage', usage: { inputTokens: 30, outputTokens: 12, reasoningTokens: 8, totalTokens: 42 } },
    ]);
  });

  it('should send the messages with the system prompt, and have OpenAI store nothing', async () => {
    const create = vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(Readable.from([]) as never);

    await openAiProvider.streamChat(REQUEST).next();

    expect(create.mock.lastCall?.[0]).toStrictEqual({
      input: [{ content: 'Question?', role: 'user' }],
      instructions: 'System.',
      model: 'gpt-test',
      safety_identifier: 'user-id',
      store: false,
      stream: true,
    });
  });

  it('should let its caller abort the request', async () => {
    const create = vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(Readable.from([]) as never);
    const { signal } = new AbortController();

    await openAiProvider.streamChat(REQUEST, signal).next();

    expect(create.mock.lastCall?.[1]?.signal).toBe(signal);
  });

  it('should send the reasoning effort when there is one', async () => {
    const create = vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(Readable.from([]) as never);

    await openAiProvider.streamChat({ ...REQUEST, reasoningEffort: 'minimal' }).next();

    expect(create.mock.lastCall?.[0].reasoning).toStrictEqual({ effort: 'minimal' });
  });

  it.each([
    { message: 'Server down', type: 'error' },
    { response: { error: { message: 'Server down' } }, type: 'response.failed' },
  ])('should throw when the stream reports a failure with the event $type', async (event) => {
    vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(Readable.from([event]) as never);

    await expect(openAiProvider.streamChat(REQUEST).next()).rejects.toThrow('OpenAI stream error: Server down');
  });
});

describe('openAiProvider.embed', () => {
  it('should give the embedding with its tokens', async () => {
    vi.spyOn(getOpenAiClient().embeddings, 'create').mockResolvedValue({
      data: [{ embedding: [0.1, 0.2] }],
      usage: { total_tokens: 3 },
    } as never);

    const result = await openAiProvider.embed('text-embedding-3-small', 'Some text');

    expect(result).toStrictEqual({ embedding: [0.1, 0.2], totalTokens: 3 });
  });

  it('should ask for the numbers as floats', async () => {
    const create = vi
      .spyOn(getOpenAiClient().embeddings, 'create')
      .mockResolvedValue({ data: [{ embedding: [0.1, 0.2] }], usage: { total_tokens: 3 } } as never);

    await openAiProvider.embed('text-embedding-3-small', 'Some text');

    expect(create).toHaveBeenCalledExactlyOnceWith({
      encoding_format: 'float',
      input: 'Some text',
      model: 'text-embedding-3-small',
    });
  });

  it('should throw when the API gives no embedding', async () => {
    vi.spyOn(getOpenAiClient().embeddings, 'create').mockResolvedValue({
      data: [],
      usage: { total_tokens: 0 },
    } as never);

    await expect(openAiProvider.embed('text-embedding-3-small', 'Some text')).rejects.toThrow(
      'OpenAI returned no embedding for the model text-embedding-3-small',
    );
  });
});
