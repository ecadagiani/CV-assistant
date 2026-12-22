/** The OpenRouter adapter, with the OpenRouter client mocked. */
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from '../types.ts';

import { collectEvents, TWO_RESULTS, TWO_TOOLS } from '../../../../../test/helpers/providerTools.ts';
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

    expect(await collectEvents(openRouterProvider.streamChat({ ...REQUEST, reasoningEffort: 'low' }))).toStrictEqual([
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

  it('puts the pieces of the calls together, and sends them with the turn and its reasoning', async () => {
    const piece = (index: number, args: string, start?: { id: string; name: string }) => ({
      function: { arguments: args, name: start?.name },
      id: start?.id,
      index,
    });
    const deltas = [
      { reasoningDetails: [{ text: 'h', type: 'reasoning.text' }] },
      { reasoningDetails: [{ signature: 'signed', type: 'reasoning.text' }] },
      { content: 'Wait.' },
      { toolCalls: [piece(0, '', { id: 'a', name: 'lookup' })] },
      { toolCalls: [piece(0, '{"word":'), piece(1, '{"word":"ze', { id: 'b', name: 'mark' })] },
      { toolCalls: [piece(0, '"zebu"}')] },
    ];
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      stream(...deltas.map((delta) => ({ choices: [{ delta }] }))) as never,
    );

    expect(await collectEvents(openRouterProvider.streamChat({ ...REQUEST, tools: TWO_TOOLS }))).toStrictEqual([
      { text: 'Wait.', type: 'text' },
      {
        calls: [
          { id: 'a', input: { word: 'zebu' }, name: 'lookup' },
          { id: 'b', input: undefined, name: 'mark' },
        ],
        turn: {
          content: 'Wait.',
          reasoningDetails: [{ signature: 'signed', text: 'h', type: 'reasoning.text' }],
          role: 'assistant',
          toolCalls: [
            { function: { arguments: '{"word":"zebu"}', name: 'lookup' }, id: 'a', type: 'function' },
            { function: { arguments: '{"word":"ze', name: 'mark' }, id: 'b', type: 'function' },
          ],
        },
        type: 'toolCalls',
      },
    ]);
  });

  it.each([
    [
      'two signed blocks',
      [
        { format: null, index: 0, text: 'Fi', type: 'reasoning.text' },
        { index: 0, text: 'rst.', type: 'reasoning.text' },
        { format: 'anthropic-claude-v1', index: 0, signature: 'one', type: 'reasoning.text' },
        { index: 0, text: 'Second.', type: 'reasoning.text' },
        { index: 0, signature: 'two', type: 'reasoning.text' },
      ],
      [
        { format: 'anthropic-claude-v1', index: 0, signature: 'one', text: 'First.', type: 'reasoning.text' },
        { index: 0, signature: 'two', text: 'Second.', type: 'reasoning.text' },
      ],
    ],
    [
      'a summary, then encrypted blocks',
      [
        { summary: 'In ', type: 'reasoning.summary' },
        { summary: 'short.', type: 'reasoning.summary' },
        { data: 'secret 1', type: 'reasoning.encrypted' },
        { data: 'secret 2', type: 'reasoning.encrypted' },
      ],
      [
        { summary: 'In short.', type: 'reasoning.summary' },
        { data: 'secret 1', type: 'reasoning.encrypted' },
        { data: 'secret 2', type: 'reasoning.encrypted' },
      ],
    ],
  ])('puts the pieces of the reasoning together: %s', async (_case, pieces, expected) => {
    const call = { function: { arguments: '{}', name: 'mark' }, id: 'a', index: 0 };
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      stream(...pieces.map((piece) => ({ choices: [{ delta: { reasoningDetails: [piece] } }] })), {
        choices: [{ delta: { toolCalls: [call] } }],
      }) as never,
    );

    const [toolCalls] = await collectEvents(openRouterProvider.streamChat({ ...REQUEST, tools: TWO_TOOLS }));

    expect(toolCalls).toMatchObject({ turn: { reasoningDetails: expected } });
  });

  it('sends an earlier turn back unchanged, then one message per result', async () => {
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(stream() as never);
    const turn = { content: '', role: 'assistant', toolCalls: [] };

    await collectEvents(openRouterProvider.streamChat({ ...REQUEST, rounds: [{ results: TWO_RESULTS, turn }] }));

    expect(send.mock.lastCall?.[0].chatRequest.messages.slice(2)).toStrictEqual([
      turn,
      { content: 'found zebu', role: 'tool', toolCallId: 'a' },
      { content: 'Done.', role: 'tool', toolCallId: 'b' },
    ]);
  });

  it.each([
    [[], undefined],
    [['lookup', 'mark'], 'none'],
    [['lookup'], 'none'],
  ])('keeps every tool in the request when it withholds %j', async (withheldTools, toolChoice) => {
    const turn = { content: '', role: 'assistant', toolCalls: [] };
    const rounds = [{ results: TWO_RESULTS, turn }];
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(stream() as never);

    await collectEvents(openRouterProvider.streamChat({ ...REQUEST, rounds, tools: TWO_TOOLS, withheldTools }));

    const request = send.mock.lastCall?.[0].chatRequest;
    expect(request?.tools).toStrictEqual(
      TWO_TOOLS.map(({ description, inputSchema, name }) => ({
        function: { description, name, parameters: inputSchema },
        type: 'function',
      })),
    );
    expect(request?.toolChoice).toBe(toolChoice);
  });

  it('throws on an error chunk, sent when the provider fails during the stream', async () => {
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      stream({ choices: [], error: { code: 502, message: 'Provider down' } }) as never,
    );

    await expect(collectEvents(openRouterProvider.streamChat(REQUEST))).rejects.toThrow(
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
