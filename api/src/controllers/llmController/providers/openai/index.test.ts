/** The OpenAI adapter, with the OpenAI client mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from '../types.ts';

import { collectEvents, TWO_RESULTS, TWO_TOOLS } from '../../../../../test/helpers/providerTools.ts';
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

const COMPLETED = {
  response: {
    usage: {
      input_tokens: 30,
      output_tokens: 12,
      output_tokens_details: { reasoning_tokens: 8 },
      total_tokens: 42,
    },
  },
  type: 'response.completed',
};
const USAGE = { type: 'usage', usage: { inputTokens: 30, outputTokens: 12, reasoningTokens: 8, totalTokens: 42 } };

/** Makes the Responses API stream these events. */
function scriptEvents(...events: object[]) {
  return vi.spyOn(getOpenAiClient().responses, 'create').mockImplementation((() =>
    Promise.resolve(
      (async function* stream() {
        for (const event of events) {
          await Promise.resolve();
          yield event;
        }
      })(),
    )) as never);
}

describe('openAiProvider.streamChat', () => {
  // incomplete: the answer reached a limit
  it.each(['response.completed', 'response.incomplete'])(
    'streams the text of the response, then its usage, and lets OpenAI store nothing, on %s',
    async (type) => {
      const create = scriptEvents(
        { type: 'response.created' },
        { delta: 'Hi', type: 'response.output_text.delta' },
        { item: { type: 'message' }, type: 'response.output_item.done' },
        { ...COMPLETED, type },
      );

      expect(await collectEvents(openAiProvider.streamChat(REQUEST))).toStrictEqual([
        { text: 'Hi', type: 'text' },
        USAGE,
      ]);
      expect(create).toHaveBeenCalledWith({
        input: REQUEST.messages,
        instructions: 'System.',
        model: 'gpt-test',
        safety_identifier: 'user-id',
        store: false,
        stream: true,
      });
    },
  );

  it('sends the reasoning effort when there is one', async () => {
    const create = scriptEvents(COMPLETED);

    await collectEvents(openAiProvider.streamChat({ ...REQUEST, reasoningEffort: 'minimal' }));

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ reasoning: { effort: 'minimal' } }));
  });

  it('sends the calls of the turn, with all its items, reasoning included', async () => {
    const items = [
      { encrypted_content: 'secret', type: 'reasoning' },
      { arguments: '{"word":"zebu"}', call_id: 'a', name: 'lookup', type: 'function_call' },
      { arguments: '{"word":"ze', call_id: 'b', name: 'mark', type: 'function_call' },
    ];
    scriptEvents(...items.map((item) => ({ item, type: 'response.output_item.done' })), COMPLETED);

    expect(await collectEvents(openAiProvider.streamChat({ ...REQUEST, tools: TWO_TOOLS }))).toStrictEqual([
      USAGE,
      {
        calls: [
          { id: 'a', input: { word: 'zebu' }, name: 'lookup' },
          { id: 'b', input: undefined, name: 'mark' },
        ],
        turn: items,
        type: 'toolCalls',
      },
    ]);
  });

  it('sends the items of an earlier turn back unchanged, then its results', async () => {
    const create = scriptEvents(COMPLETED);
    const turn = [{ encrypted_content: 'secret', type: 'reasoning' }];

    await collectEvents(openAiProvider.streamChat({ ...REQUEST, rounds: [{ results: TWO_RESULTS, turn }] }));

    expect(create.mock.lastCall?.[0].input).toStrictEqual([
      ...REQUEST.messages,
      ...turn,
      { call_id: 'a', output: 'found zebu', type: 'function_call_output' },
      { call_id: 'b', output: 'Done.', type: 'function_call_output' },
    ]);
  });

  it.each([
    [[], undefined],
    [['lookup', 'mark'], 'none'],
    [['lookup'], { mode: 'auto', tools: [{ name: 'mark', type: 'function' }], type: 'allowed_tools' }],
  ])('keeps every tool in the request when it withholds %j', async (withheldTools, toolChoice) => {
    const create = scriptEvents(COMPLETED);

    await collectEvents(openAiProvider.streamChat({ ...REQUEST, tools: TWO_TOOLS, withheldTools }));

    const params = create.mock.lastCall?.[0];
    expect(params?.tools).toStrictEqual(
      TWO_TOOLS.map(({ description, inputSchema, name }) => ({
        description,
        name,
        parameters: inputSchema,
        strict: false,
        type: 'function',
      })),
    );
    expect(params?.tool_choice).toStrictEqual(toolChoice);
  });

  it.each([
    { message: 'Server down', type: 'error' },
    { response: { error: { message: 'Server down' } }, type: 'response.failed' },
  ])('throws on the event $type, sent when the request fails during the stream', async (event) => {
    scriptEvents(event);

    await expect(collectEvents(openAiProvider.streamChat(REQUEST))).rejects.toThrow('OpenAI stream error: Server down');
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
